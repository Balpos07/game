import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  DEFAULT_PLAYER_PROGRESS,
  LEGACY_PROGRESS_KEY,
  PLAYER_AVATARS,
  parseQuestProgress,
  questProgressKey,
  type PlayerProgress,
  type QuestProgress,
} from '@/lib/playerProgress';
import { storage } from '@/lib/storage';
import {
  ensureGuestSession,
  getGuestProgress,
  getProfile,
  type GuestProgressResponse,
  type ProfileResponse,
} from '@/lib/api';

/** Everything the server knows about the player. Nothing here comes from the device. */
function fromServer(data: ProfileResponse | GuestProgressResponse): Omit<PlayerProgress, keyof QuestProgress> {
  const account = 'user' in data ? data : null;
  return {
    xp: data.progress.xp,
    currentDailyStreak: data.progress.currentStreak,
    bestDailyStreak: data.progress.longestStreak,
    lastPlayedDate: data.progress.lastPlayedDay ?? '',
    personalBests: data.personalBests,
    gamesPlayed: data.stats.gamesPlayed,
    bestAccuracy: data.stats.bestAccuracy,
    bestStreak: data.stats.bestAnswerStreak,
    avatar: account?.user.avatarRef || PLAYER_AVATARS[0],
    photo: account?.photo,
    gameHistory: data.history.map(entry => ({
      gameId: entry.gameId,
      title: entry.title,
      category: entry.category,
      score: entry.score,
      correctAnswers: entry.correctAnswers,
      totalQuestions: entry.totalItems,
      xpEarned: entry.xpEarned,
      completedAt: Date.parse(entry.completedAt),
      challengeId: entry.challengeId,
      missed: entry.missed,
    })),
    categoryStats: Object.fromEntries(Object.entries(data.categoryStats).map(([category, stats]) => [
      category,
      { gamesPlayed: stats.gamesPlayed, correctAnswers: stats.correctAnswers, totalQuestions: stats.totalItems },
    ])),
    unlockedAchievementIds: data.badges,
  };
}

/** Daily goals and story quests aren't on the server yet, so they are kept here, separately per player. */
async function loadQuestProgress(uid: string | null): Promise<QuestProgress> {
  const key = questProgressKey(uid);
  const saved = await storage.getItem(key);
  if (saved) return parseQuestProgress(saved);
  // Older versions kept one record for the whole device. The first player to open the app takes it over.
  const legacy = await storage.getItem(LEGACY_PROGRESS_KEY);
  const quests = parseQuestProgress(legacy);
  if (legacy) {
    await storage.setItem(key, JSON.stringify(quests));
    await storage.removeItem(LEGACY_PROGRESS_KEY);
  }
  return quests;
}

/**
 * The player's progress, loaded from the server each time the screen comes into
 * view. `setProgress` changes this screen's copy only: apart from quests,
 * nothing set through it is saved.
 */
export function usePlayerProgress(uid: string | null, authLoading: boolean) {
  const [progress, setProgress] = useState<PlayerProgress>(DEFAULT_PLAYER_PROGRESS);
  /** Whose progress is loaded; undefined until the first load has finished. */
  const [owner, setOwner] = useState<string | null | undefined>(undefined);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    if (authLoading) return;
    requestRef.current += 1;
    const request = requestRef.current;
    const quests = await loadQuestProgress(uid);
    try {
      if (!uid) await ensureGuestSession();
      const data = uid ? await getProfile() : await getGuestProgress();
      if (request !== requestRef.current) return;
      setProgress({ ...fromServer(data), ...quests });
      setLoaded(true);
      setError(null);
    } catch (loadError) {
      if (request !== requestRef.current) return;
      setError(loadError instanceof Error ? loadError.message : 'Your progress could not be loaded.');
      // Keep what this player already sees; never show another player's figures.
      setProgress(current => ({ ...current, ...quests }));
    }
    setOwner(uid);
  }, [uid, authLoading]);

  useEffect(() => {
    // A different player: forget the last one's figures straight away.
    setProgress(DEFAULT_PLAYER_PROGRESS);
    setLoaded(false);
    setOwner(undefined);
  }, [uid]);

  useFocusEffect(useCallback(() => {
    void load();
    return () => { requestRef.current += 1; };
  }, [load]));

  const {
    dailyMissionDate, completedDailyMissionIds, completedStoryQuestIds, completedEventId, completedEventWeek,
  } = progress;
  useEffect(() => {
    if (owner === undefined || owner !== uid) return;
    const quests: QuestProgress = {
      dailyMissionDate, completedDailyMissionIds, completedStoryQuestIds, completedEventId, completedEventWeek,
    };
    void storage.setItem(questProgressKey(uid), JSON.stringify(quests));
  }, [owner, uid, dailyMissionDate, completedDailyMissionIds, completedStoryQuestIds, completedEventId, completedEventWeek]);

  return {
    progress,
    setProgress,
    /** The first load has finished, whether or not it worked. */
    ready: !authLoading && owner === uid,
    /** The figures shown came from the server. */
    loaded,
    error,
    retrySync: () => { void load(); },
  };
}
