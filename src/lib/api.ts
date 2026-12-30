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
  bestStreak: number;
  /** Reflection games only: who scored the written answers. */
  gradingMethod?: 'ai' | 'rubric';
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
    /** Reflection games only: each scored 0 to 10. */
    criteria?: { relevance: number; clarity: number; depth: number; originality: number };
    feedback?: string;
    explanation?: string;
    reference?: string;
  }>;
  leaderboard: {
    eligible: boolean;
    reason?: 'guest' | 'practice' | 'disabled' | 'challenge';
    newBestOfDay?: boolean;
  };
};

export type BackendGameId =
  | 'trivia-sprint'
  | 'is-it-biblical'
  | 'bible-or-bluff'
  | 'complete-scripture'
  | 'who-am-i'
  | 'bible-a-z'
  | 'no-yes-or-no'
  | 'explain-in-30'
  | 'what-would-you-do'
  | 'ten-second-debate';

export const BACKEND_GAME_IDS: readonly BackendGameId[] = [
  'trivia-sprint',
  'is-it-biblical',
  'bible-or-bluff',
  'complete-scripture',
  'who-am-i',
  'bible-a-z',
  'no-yes-or-no',
  'explain-in-30',
  'what-would-you-do',
  'ten-second-debate',
];

export function isBackendGameId(id: string): id is BackendGameId {
  return BACKEND_GAME_IDS.includes(id as BackendGameId);
}

/** Worked out by the server from the rounds it has stored. */
export type PlayerStatsResponse = {
  stats: { gamesPlayed: number; bestAccuracy: number; bestAnswerStreak: number };
  history: Array<{
    sessionId: string;
    gameId: string;
    title: string;
    category: string;
    score: number;
    correctAnswers: number;
    totalItems: number;
    xpEarned: number;
    completedAt: string;
    challengeId?: string;
    missed: Array<{ itemId: string; prompt: string; correctAnswer: string; explanation?: string }>;
  }>;
  categoryStats: Record<string, { gamesPlayed: number; correctAnswers: number; totalItems: number }>;
  badges: string[];
};

export type GuestProgressResponse = PlayerStatsResponse & {
  progress: ApiProgress;
  personalBests: Record<string, number>;
};

export type ProfileResponse = PlayerStatsResponse & {
  user: ApiUser;
  /** An uploaded photo as a data URI. */
  photo?: string;
  progress: ApiProgress;
  personalBests: Record<string, number>;
  xpIntoLevel: number;
  xpPerLevel: number;
};

export type UpdateProfileInput = {
  displayName?: string;
  avatarRef?: string;
};

export type LeaderboardPeriod = 'day' | 'week' | 'month';

export type LeaderboardEntry = {
  rank: number;
  displayName: string;
  avatarRef?: string;
  score: number;
  correctAnswers?: number;
  hardExpertCorrect?: number;
  gatesPassed?: number;
  totalResponseTimeMs: number;
  day: string;
  isMe: boolean;
};

export type LeaderboardResponse = {
  gameId: BackendGameId;
  period: LeaderboardPeriod;
  from: string;
  to: string;
  generatedAt: string;
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
};

export type ChallengeSettingsInput = {
  itemsPerRound?: number;
  difficulty?: 'mixed' | 'easy' | 'medium' | 'hard' | 'expert';
  category?: 'nigerian_culture' | 'history' | 'technology' | 'geography' | 'world_capitals' | 'landmarks';
  timeLimitSec?: 10 | 15 | 20 | 30;
  maxPlayers?: number;
};

export type ChallengeSettingsOut = {
  itemsPerRound: number;
  difficulty: 'mixed' | 'easy' | 'medium' | 'hard' | 'expert';
  category?: string;
  timeLimitSec: number;
  maxPlayers: number;
};

export type ChallengeSummary = {
  challengeId: string;
  code: string;
  shareUrl?: string;
  gameId: BackendGameId;
  status: 'open' | 'completed' | 'expired';
  settings: ChallengeSettingsOut;
  createdAt: string;
  expiresAt: string;
  completedAt?: string;
  memberCount: number;
  maxPlayers: number;
  itemCount: number;
  isOwner: boolean;
  hasPlayed: boolean;
  rematchOf?: string;
};

export type JoinChallengeResponse = ChallengeSummary & { joined: boolean };

export type ChallengeMember = {
  displayName: string;
  avatarRef?: string;
  isMe: boolean;
};

export type ChallengeHistoryItem = {
  challengeId: string;
  code?: string;
  gameId: BackendGameId;
  status: 'open' | 'completed' | 'expired';
  outcome: 'won' | 'lost' | 'draw' | 'waiting' | 'pending' | 'expired';
  createdAt: string;
  expiresAt: string;
  completedAt?: string;
  memberCount: number;
  players: ChallengeMember[];
  mine: {
    score: number;
    correctAnswers: number;
    accuracy: number;
    rank: number;
  } | null;
  winner: ChallengeMember | null;
  settings: ChallengeSettingsOut;
};

export type ChallengeHistoryResponse = {
  items: ChallengeHistoryItem[];
  nextCursor: string | null;
};

export type ChallengePreview = {
  gameId: BackendGameId;
  status: 'open' | 'completed' | 'expired';
  creator: ChallengeMember;
  memberCount: number;
  maxPlayers: number;
  settings: ChallengeSettingsOut;
  expiresAt: string;
  isMember: boolean;
  joinable: boolean;
};

export type ChallengeScoreEntry = {
  rank: number;
  displayName: string;
  avatarRef?: string;
  score: number;
  correctAnswers: number;
  accuracy: number;
  totalResponseTimeMs: number;
  submittedAt: string;
  isMe: boolean;
  isWinner: boolean;
};

export type ChallengeScoresResponse = ChallengeSummary & {
  outcome: 'won' | 'lost' | 'draw' | 'waiting' | 'pending' | 'expired';
  result: {
    winner: ChallengeMember | null;
    decidedBy: 'score' | 'accuracy' | 'time' | 'draw';
  } | null;
  entries: ChallengeScoreEntry[];
  pending: ChallengeMember[];
  rematch: { challengeId: string; code: string } | null;
};

export type ReportReason = 'wrong_answer' | 'typo' | 'offensive' | 'other';

export type ReportResult = {
  reportId: string;
  itemSentToReview: boolean;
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
  if (response.status === 401 && accessToken && options.retryAuth !== false && body?.code !== 'INVALID_REFRESH_TOKEN') {
    const refreshed = await refreshTokens();
    if (refreshed) return apiRequest<T>(path, init, { ...options, retryAuth: false });
  }
  // The guest pass was turned into an account, or has expired: start a new one.
  if (
    headers.has('X-Guest-Token') && options.retryAuth !== false
    && (body?.code === 'GUEST_CLAIMED' || body?.code === 'GUEST_INVALID')
  ) {
    if (await storage.getItem(GUEST_TOKEN_KEY) === guestToken) await storage.removeItem(GUEST_TOKEN_KEY);
    await ensureGuestSession();
    return apiRequest<T>(path, init, { ...options, retryAuth: false });
  }
  if (response.status === 403 && body?.code === 'ACCOUNT_SUSPENDED') {
    await storage.removeItem(ACCESS_TOKEN_KEY);
    await storage.removeItem(REFRESH_TOKEN_KEY);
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
  // The guest pass now belongs to this account and can't be used again after signing out.
  await storage.removeItem(GUEST_TOKEN_KEY);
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
  return apiRequest<ProfileResponse>('/profile');
}

export function updateProfile(input: UpdateProfileInput) {
  return apiRequest<ProfileResponse>('/profile', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function updateProfilePhoto(photo: string) {
  return apiRequest<ProfileResponse>('/profile/photo', {
    method: 'PUT',
    body: JSON.stringify({ photo }),
  });
}

export function getGuestProgress() {
  return apiRequest<GuestProgressResponse>('/guest/progress');
}

export function getLeaderboard(
  gameId: BackendGameId,
  period: LeaderboardPeriod = 'day',
  limit = 50,
) {
  const params = new URLSearchParams({
    gameId,
    period,
    limit: String(Math.max(1, Math.min(100, limit))),
  });
  return apiRequest<LeaderboardResponse>(`/leaderboard?${params.toString()}`);
}

export function createChallenge(gameId: BackendGameId, settings?: ChallengeSettingsInput) {
  return apiRequest<ChallengeSummary>('/challenges', {
    method: 'POST',
    body: JSON.stringify(settings ? { gameId, settings } : { gameId }),
  });
}

export function listChallenges(limit = 20, cursor?: string) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set('cursor', cursor);
  return apiRequest<ChallengeHistoryResponse>(`/challenges?${params.toString()}`);
}

export function previewChallenge(code: string) {
  const cleanCode = code.replace(/[\s-]/g, '');
  return apiRequest<ChallengePreview>(`/challenges/preview/${encodeURIComponent(cleanCode)}`);
}

export function joinChallenge(code: string) {
  const cleanCode = code.replace(/[\s-]/g, '');
  return apiRequest<JoinChallengeResponse>('/challenges/join', {
    method: 'POST',
    body: JSON.stringify({ code: cleanCode }),
  });
}

export function getChallengeScores(challengeId: string) {
  return apiRequest<ChallengeScoresResponse>(`/challenges/${encodeURIComponent(challengeId)}/scores`);
}

export function rematchChallenge(challengeId: string) {
  return apiRequest<JoinChallengeResponse>(`/challenges/${encodeURIComponent(challengeId)}/rematch`, {
    method: 'POST',
  });
}

export function reportItem(itemId: string, reason: ReportReason, note?: string) {
  return apiRequest<ReportResult>('/reports', {
    method: 'POST',
    body: JSON.stringify(note ? { itemId, reason, note } : { itemId, reason }),
  });
}

export function healthCheck() {
  return apiRequest<{ status?: string }>('/healthz', {}, { allowGuest: false, retryAuth: false });
}

export async function getStoredAccessToken(): Promise<string | null> {
  return storage.getItem(ACCESS_TOKEN_KEY);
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

/** Trivia Sprint's 50/50, once per round. Returns two wrong options to hide, by position. */
export function requestFiftyFifty(sessionId: string, itemId: string) {
  return apiRequest<{ itemId: string; removedChoiceIndexes: number[] }>(
    `/sessions/${encodeURIComponent(sessionId)}/fifty-fifty`,
    { method: 'POST', body: JSON.stringify({ itemId }) },
  );
}

export function submitSession(sessionId: string, answers: SessionAnswer[]) {
  return apiRequest<SubmitSessionResult>(`/sessions/${encodeURIComponent(sessionId)}/submit`, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}
