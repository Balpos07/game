import { Platform } from 'react-native';
import { storage } from './storage';

const configuredApiUrl = process.env.EXPO_PUBLIC_UNPACK_API_URL?.replace(/\/$/, '');
export const API_BASE_URL = configuredApiUrl || 'https://unpack-api.onrender.com';
export const API_PROXY_URL =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? '/api/unpack'
    : API_BASE_URL;

export const ACCESS_TOKEN_KEY = 'unpack-access-token';
export const REFRESH_TOKEN_KEY = 'unpack-refresh-token';
export const GUEST_TOKEN_KEY = 'unpack-guest-token';

export type ApiUser = {
  id: string;
  email: string;
  displayName: string;
  role: 'player' | 'editor' | 'admin';
  avatarRef?: string;
};

export type ApiProgress = {
  xp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastPlayedDay?: string;
  playedGames: string[];
};

export type ApiAuthResult = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: ApiUser;
  guestClaim: 'none' | 'claimed' | 'already_claimed' | 'not_found';
};

export type ServedItem = {
  id: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  timeLimitSec: number;
  prompt: string;
  options?: string[];
  clues?: string[];
  category?: string;
  perspectives?: string[];
  codeSnippet?: string;
  hintEmoji?: string;
  letter?: string;
};

export type StartedSession = {
  sessionId: string;
  gameId: string;
  mode: 'ranked' | 'practice';
  challengeId?: string;
  startedAt: string;
  submitBy: string;
  items: ServedItem[];
};

export type SessionAnswer = {
  itemId: string;
  timeMs: number;
  choiceIndex?: number;
  text?: string;
  side?: 'for' | 'against';
  perspectiveIndex?: number;
  clueNumber?: number;
};

export type SubmitSessionResult = {
  sessionId: string;
  gameId: string;
  mode: 'ranked' | 'practice';
  score: number;
  correctAnswers: number;
  totalItems: number;
  progress: {
    xpEarned: number;
    xp: number;
    level: number;
    previousLevel: number;
    leveledUp: boolean;
    currentStreak: number;
    longestStreak: number;
  };
  items: Array<{
    itemId: string;
    answered: boolean;
    correct: boolean;
    timeMs: number;
    points: { total: number };
    correctChoiceIndex?: number;
    correctAnswer?: string;
    gateFailure?: string;
    explanation?: string;
    reference?: string;
  }>;
  leaderboard: {
    eligible: boolean;
    reason?: 'guest' | 'practice' | 'disabled' | 'challenge';
    newBestOfDay?: boolean;
  };
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

async function readJson(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  retries = 3,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
      }
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  options: { allowGuest?: boolean; retryAuth?: boolean } = {},
): Promise<T> {
  const accessToken = await storage.getItem(ACCESS_TOKEN_KEY);
  const guestToken = await storage.getItem(GUEST_TOKEN_KEY);
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (options.allowGuest !== false && !accessToken && guestToken) {
    headers.set('X-Guest-Token', guestToken);
  }

  let response: Response;
  const directUrl = `${API_BASE_URL}${path}`;
  const proxyUrl = `${API_PROXY_URL}${path}`;
  try {
    response = await fetchWithRetry(directUrl, { ...init, headers });
  } catch (error) {
    if (proxyUrl !== directUrl) {
      try {
        response = await fetchWithRetry(proxyUrl, { ...init, headers });
      } catch (retryError) {
        throw new ApiError(
          'Could not connect to the UNPACK backend. Check the internet connection and try again.',
          0,
          'NETWORK_ERROR',
        );
      }
    } else {
      throw new ApiError(
        'Could not connect to the UNPACK backend. Check the internet connection and try again.',
        0,
        'NETWORK_ERROR',
      );
    }
  }
  if (response.ok) return readJson(response) as Promise<T>;

  const body = await readJson(response) as { code?: string; message?: string | string[] } | null;
  if (response.status === 401 && accessToken && options.retryAuth !== false) {
    const refreshed = await refreshTokens();
    if (refreshed) return apiRequest<T>(path, init, { ...options, retryAuth: false });
  }
  const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message;
  throw new ApiError(message || 'The backend request failed.', response.status, body?.code);
}

let pendingGuestSession: Promise<string> | null = null;
let pendingTokenRefresh: Promise<boolean> | null = null;

export async function ensureGuestSession(): Promise<string> {
  const saved = await storage.getItem(GUEST_TOKEN_KEY);
  if (saved) return saved;
  if (!pendingGuestSession) {
    pendingGuestSession = apiRequest<{ guestToken: string }>(
      '/guest/sessions',
      { method: 'POST' },
      { allowGuest: false },
    )
      .then(async (result) => {
        await storage.setItem(GUEST_TOKEN_KEY, result.guestToken);
        return result.guestToken;
      })
      .finally(() => {
        pendingGuestSession = null;
      });
  }
  return pendingGuestSession;
}

export async function saveAuthResult(result: ApiAuthResult): Promise<void> {
  await storage.setItem(ACCESS_TOKEN_KEY, result.accessToken);
  await storage.setItem(REFRESH_TOKEN_KEY, result.refreshToken);
}

export async function clearAuth(): Promise<void> {
  const refreshToken = await storage.getItem(REFRESH_TOKEN_KEY);
  if (refreshToken) {
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      }, { allowGuest: false, retryAuth: false });
    } catch {
      // Local sign-out must still succeed if the backend is unavailable.
    }
  }
  await storage.removeItem(ACCESS_TOKEN_KEY);
  await storage.removeItem(REFRESH_TOKEN_KEY);
}

export async function refreshTokens(): Promise<boolean> {
  if (pendingTokenRefresh) return pendingTokenRefresh;
  const refreshToken = await storage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return false;
  pendingTokenRefresh = (async () => {
    try {
      const result = await apiRequest<{ accessToken: string; refreshToken: string }>(
        '/auth/refresh',
        { method: 'POST', body: JSON.stringify({ refreshToken }) },
        { allowGuest: false, retryAuth: false },
      );
      await storage.setItem(ACCESS_TOKEN_KEY, result.accessToken);
      await storage.setItem(REFRESH_TOKEN_KEY, result.refreshToken);
      return true;
    } catch {
      await storage.removeItem(ACCESS_TOKEN_KEY);
      await storage.removeItem(REFRESH_TOKEN_KEY);
      return false;
    } finally {
      pendingTokenRefresh = null;
    }
  })();
  return pendingTokenRefresh;
}

export function getMe() {
  return apiRequest<{ user: ApiUser }>('/me');
}

export function getProfile() {
  return apiRequest<{ progress: ApiProgress }>('/profile');
}

export function getGuestProgress() {
  return apiRequest<{ progress: ApiProgress }>('/guest/progress');
}

export async function getStoredAccessToken(): Promise<string | null> {
  return storage.getItem(ACCESS_TOKEN_KEY);
}

export function offlineProgressFromLocal(progress: {
  xp: number;
  currentDailyStreak: number;
  bestDailyStreak: number;
  lastPlayedDate: string;
  gameHistory: Array<{ gameId: string }>;
}) {
  return {
    xp: progress.xp,
    currentStreak: progress.currentDailyStreak,
    longestStreak: progress.bestDailyStreak,
    lastPlayedDay: progress.lastPlayedDate || undefined,
    playedGames: [...new Set(progress.gameHistory.map(entry => entry.gameId))],
  };
}

export function startSession(gameId: string, options: { mode?: 'ranked' | 'practice'; challengeId?: string } = {}) {
  return apiRequest<StartedSession>('/sessions', {
    method: 'POST',
    body: JSON.stringify({
      gameId: options.challengeId ? undefined : gameId,
      challengeId: options.challengeId,
      mode: options.mode ?? 'ranked',
    }),
  });
}

export function submitSession(sessionId: string, answers: SessionAnswer[]) {
  return apiRequest<SubmitSessionResult>(`/sessions/${encodeURIComponent(sessionId)}/submit`, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}
