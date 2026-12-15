export const PLAYER_PROGRESS_KEY = 'trivia-quest-player-progress';
export const XP_PER_LEVEL = 250;
export const XP_PER_CORRECT_ANSWER = 5;
export const XP_ROUND_COMPLETION_BONUS = 10;
export const XP_PERFECT_ROUND_BONUS = 15;
export const PLAYER_AVATARS = ['🇳🇬', '🦁', '⚽', '🎧', '🎮', '🌟'] as const;

export type GameHistoryEntry = {
  gameId: string;
  title: string;
  category: string;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  xpEarned: number;
  completedAt: number;
  challengeId?: string;
  missedQuestionIds?: string[];
};

export type GameCategoryStats = {
  gamesPlayed: number;
  correctAnswers: number;
  totalQuestions: number;
};

export type PlayerProgress = {
  xp: number;
  gamesPlayed: number;
  bestAccuracy: number;
  bestStreak: number;
  avatar: string;
  currentDailyStreak: number;
  bestDailyStreak: number;
  lastPlayedDate: string;
  dailyMissionDate: string;
  completedDailyMissionIds: string[];
  completedStoryQuestIds: string[];
  completedEventId: string;
  completedEventWeek: string;
  gameHistory: GameHistoryEntry[];
  personalBests: Record<string, number>;
  categoryStats: Record<string, GameCategoryStats>;
  unlockedAchievementIds: string[];
};

export type RunType = 'standard' | 'daily' | 'event' | 'story';

export type RoundAnswer = { questionId: string; isCorrect: boolean };
export type RoundQuestion = { id: string; category: string };

export const DEFAULT_PLAYER_PROGRESS: PlayerProgress = {
  xp: 0,
  gamesPlayed: 0,
  bestAccuracy: 0,
  bestStreak: 0,
  avatar: PLAYER_AVATARS[0],
  currentDailyStreak: 0,
  bestDailyStreak: 0,
  lastPlayedDate: '',
  dailyMissionDate: '',
  completedDailyMissionIds: [],
  completedStoryQuestIds: [],
  completedEventId: '',
  completedEventWeek: '',
  gameHistory: [],
  personalBests: {},
  categoryStats: {},
  unlockedAchievementIds: [],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isGameHistoryEntry(value: unknown): value is GameHistoryEntry {
  if (!isRecord(value)) return false;
  return typeof value.gameId === 'string'
    && typeof value.title === 'string'
    && typeof value.category === 'string'
    && typeof value.score === 'number' && Number.isFinite(value.score) && value.score >= 0
    && typeof value.correctAnswers === 'number' && Number.isFinite(value.correctAnswers) && value.correctAnswers >= 0
    && typeof value.totalQuestions === 'number' && Number.isFinite(value.totalQuestions) && value.totalQuestions >= 0
    && typeof value.xpEarned === 'number' && Number.isFinite(value.xpEarned) && value.xpEarned >= 0
    && typeof value.completedAt === 'number' && Number.isFinite(value.completedAt)
    && (value.challengeId === undefined || typeof value.challengeId === 'string')
    && (value.missedQuestionIds === undefined || (
      Array.isArray(value.missedQuestionIds)
      && value.missedQuestionIds.every(questionId => typeof questionId === 'string')
    ));
}

export function parsePlayerProgress(value: unknown): PlayerProgress {
  if (!value || typeof value !== 'object') throw new Error('Saved player progress is not an object.');
  const progress = value as Partial<PlayerProgress>;
  const currentDailyStreak = progress.currentDailyStreak ?? 0;
  const bestDailyStreak = progress.bestDailyStreak ?? 0;
  const lastPlayedDate = progress.lastPlayedDate ?? '';
  const dailyMissionDate = progress.dailyMissionDate ?? '';
  const completedDailyMissionIds = progress.completedDailyMissionIds ?? [];
  const completedStoryQuestIds = progress.completedStoryQuestIds ?? [];
  const completedEventId = progress.completedEventId ?? '';
  const completedEventWeek = progress.completedEventWeek ?? '';
  const gameHistory = progress.gameHistory ?? [];
  const personalBests = progress.personalBests ?? {};
  const categoryStats = progress.categoryStats ?? {};
  const unlockedAchievementIds = progress.unlockedAchievementIds ?? [];
  if (
    typeof progress.xp !== 'number' || !Number.isFinite(progress.xp) || progress.xp < 0 ||
    typeof progress.gamesPlayed !== 'number' || !Number.isFinite(progress.gamesPlayed) || progress.gamesPlayed < 0 ||
    typeof progress.bestAccuracy !== 'number' || !Number.isFinite(progress.bestAccuracy) || progress.bestAccuracy < 0 || progress.bestAccuracy > 100 ||
    typeof progress.bestStreak !== 'number' || !Number.isFinite(progress.bestStreak) || progress.bestStreak < 0 ||
    typeof progress.avatar !== 'string' || !PLAYER_AVATARS.includes(progress.avatar as typeof PLAYER_AVATARS[number]) ||
    typeof currentDailyStreak !== 'number' || !Number.isFinite(currentDailyStreak) || currentDailyStreak < 0 ||
    typeof bestDailyStreak !== 'number' || !Number.isFinite(bestDailyStreak) || bestDailyStreak < 0 ||
    typeof lastPlayedDate !== 'string' ||
    typeof dailyMissionDate !== 'string' ||
    !Array.isArray(completedDailyMissionIds) || !completedDailyMissionIds.every(id => typeof id === 'string') ||
    !Array.isArray(completedStoryQuestIds) || !completedStoryQuestIds.every(id => typeof id === 'string') ||
    typeof completedEventId !== 'string' ||
    typeof completedEventWeek !== 'string' ||
    !Array.isArray(gameHistory) || !gameHistory.every(isGameHistoryEntry) ||
    !isRecord(personalBests) || !Object.values(personalBests).every(score => (
      typeof score === 'number' && Number.isFinite(score) && score >= 0
    )) ||
    !isRecord(categoryStats) || !Object.values(categoryStats).every(stats => (
      isRecord(stats)
        && typeof stats.gamesPlayed === 'number' && Number.isFinite(stats.gamesPlayed) && stats.gamesPlayed >= 0
        && typeof stats.correctAnswers === 'number' && Number.isFinite(stats.correctAnswers) && stats.correctAnswers >= 0
        && typeof stats.totalQuestions === 'number' && Number.isFinite(stats.totalQuestions) && stats.totalQuestions >= 0
    )) ||
    !Array.isArray(unlockedAchievementIds) || !unlockedAchievementIds.every(id => typeof id === 'string')
  ) {
    throw new Error('Saved player progress contains invalid values.');
  }
  return {
    xp: progress.xp,
    gamesPlayed: progress.gamesPlayed,
    bestAccuracy: progress.bestAccuracy,
    bestStreak: progress.bestStreak,
    avatar: progress.avatar,
    currentDailyStreak,
    bestDailyStreak,
    lastPlayedDate,
    dailyMissionDate,
    completedDailyMissionIds,
    completedStoryQuestIds,
    completedEventId,
    completedEventWeek,
    gameHistory,
    personalBests: personalBests as Record<string, number>,
    categoryStats: categoryStats as Record<string, GameCategoryStats>,
    unlockedAchievementIds,
  };
}

export function mergePlayerProgress(local: PlayerProgress, account: PlayerProgress): PlayerProgress {
  const latest = local.lastPlayedDate > account.lastPlayedDate ? local : account;
  const dailyProgress = local.dailyMissionDate > account.dailyMissionDate ? local
    : account.dailyMissionDate > local.dailyMissionDate ? account
      : {
          ...account,
          completedDailyMissionIds: [...new Set([
            ...local.completedDailyMissionIds,
            ...account.completedDailyMissionIds,
          ])],
        };
  const eventProgress = local.completedEventWeek > account.completedEventWeek ? local : account;
  const mergedHistory = new Map<string, GameHistoryEntry>();
  [...local.gameHistory, ...account.gameHistory].forEach(entry => {
    const key = `${entry.gameId}:${entry.completedAt}:${entry.score}`;
    const previous = mergedHistory.get(key);
    mergedHistory.set(key, previous
      ? { ...previous, ...entry, missedQuestionIds: entry.missedQuestionIds ?? previous.missedQuestionIds }
      : entry);
  });
  const gameHistory = [...mergedHistory.values()]
    .sort((a, b) => b.completedAt - a.completedAt)
    .slice(0, 100);
  const personalBests: Record<string, number> = {};
  new Set([...Object.keys(local.personalBests), ...Object.keys(account.personalBests)]).forEach(gameId => {
    personalBests[gameId] = Math.max(
      local.personalBests[gameId] ?? 0,
      account.personalBests[gameId] ?? 0,
    );
  });
  const categoryStats: Record<string, GameCategoryStats> = {};
  new Set([...Object.keys(local.categoryStats), ...Object.keys(account.categoryStats)]).forEach(category => {
    const localStats = local.categoryStats[category];
    const accountStats = account.categoryStats[category];
    categoryStats[category] = {
      gamesPlayed: Math.max(localStats?.gamesPlayed ?? 0, accountStats?.gamesPlayed ?? 0),
      correctAnswers: Math.max(localStats?.correctAnswers ?? 0, accountStats?.correctAnswers ?? 0),
      totalQuestions: Math.max(localStats?.totalQuestions ?? 0, accountStats?.totalQuestions ?? 0),
    };
  });
  return {
    xp: Math.max(local.xp, account.xp),
    gamesPlayed: Math.max(local.gamesPlayed, account.gamesPlayed),
    bestAccuracy: Math.max(local.bestAccuracy, account.bestAccuracy),
    bestStreak: Math.max(local.bestStreak, account.bestStreak),
    avatar: account.avatar,
    currentDailyStreak: latest.currentDailyStreak,
    bestDailyStreak: Math.max(local.bestDailyStreak, account.bestDailyStreak),
    lastPlayedDate: latest.lastPlayedDate,
    dailyMissionDate: dailyProgress.dailyMissionDate,
    completedDailyMissionIds: dailyProgress.completedDailyMissionIds,
    completedStoryQuestIds: [...new Set([
      ...local.completedStoryQuestIds,
      ...account.completedStoryQuestIds,
    ])],
    completedEventId: eventProgress.completedEventId,
    completedEventWeek: eventProgress.completedEventWeek,
    gameHistory,
    personalBests,
    categoryStats,
    unlockedAchievementIds: [...new Set([
      ...local.unlockedAchievementIds,
      ...account.unlockedAchievementIds,
    ])],
  };
}

export function calculateRoundXp(correctAnswers: number, totalQuestions: number): number {
  if (totalQuestions <= 0) return 0;
  const accuracy = correctAnswers / totalQuestions;
  return (
    correctAnswers * XP_PER_CORRECT_ANSWER +
    XP_ROUND_COMPLETION_BONUS +
    (accuracy === 1 ? XP_PERFECT_ROUND_BONUS : 0)
  );
}

export function getLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPreviousLocalDateKey(date: Date): string {
  const previousDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(previousDate);
}

export function getWeekKey(date: Date): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return getLocalDateKey(monday);
}

export function calculateParticipationRewards(
  progress: PlayerProgress,
  run: { today: string; previousDay: string; xpEarned: number },
): { progress: PlayerProgress; xpEarned: number } {
  const currentMissionIds = progress.dailyMissionDate === run.today
    ? progress.completedDailyMissionIds
    : [];
  const missionReward = currentMissionIds.includes('finish-a-round') ? 0 : 10;
  const completedDailyMissionIds = [...new Set([...currentMissionIds, 'finish-a-round'])];
  const playStreak = progress.lastPlayedDate === run.today
    ? progress.currentDailyStreak
    : progress.lastPlayedDate === run.previousDay
      ? progress.currentDailyStreak + 1
      : 1;
  const streakBonus = progress.lastPlayedDate !== run.today && playStreak === 3 ? 10 : 0;
  const xpEarned = Math.max(0, run.xpEarned) + missionReward + streakBonus;

  return {
    progress: {
      ...progress,
      xp: progress.xp + xpEarned,
      gamesPlayed: progress.gamesPlayed + 1,
      currentDailyStreak: playStreak,
      bestDailyStreak: Math.max(progress.bestDailyStreak, playStreak),
      lastPlayedDate: run.today,
      dailyMissionDate: run.today,
      completedDailyMissionIds,
    },
    xpEarned,
  };
}

export function recordGameResult(
  progress: PlayerProgress,
  result: Omit<GameHistoryEntry, 'completedAt'> & { completedAt?: number },
): PlayerProgress {
  const entry: GameHistoryEntry = {
    ...result,
    completedAt: result.completedAt ?? Date.now(),
  };
  const gameHistory = [entry, ...progress.gameHistory]
    .sort((a, b) => b.completedAt - a.completedAt)
    .slice(0, 100);
  const personalBests = {
    ...progress.personalBests,
    [entry.gameId]: Math.max(progress.personalBests[entry.gameId] ?? 0, entry.score),
  };
  const previousStats = progress.categoryStats[entry.category] ?? {
    gamesPlayed: 0,
    correctAnswers: 0,
    totalQuestions: 0,
  };
  const categoryStats = {
    ...progress.categoryStats,
    [entry.category]: {
      gamesPlayed: previousStats.gamesPlayed + 1,
      correctAnswers: previousStats.correctAnswers + entry.correctAnswers,
      totalQuestions: previousStats.totalQuestions + entry.totalQuestions,
    },
  };
  const completedGameIds = new Set(gameHistory.map(item => item.gameId));
  const bibleStats = categoryStats.bible;
  const unlocks: string[] = [];

  if (progress.gamesPlayed >= 1) unlocks.push('first-game');
  if (entry.totalQuestions > 0 && entry.correctAnswers === entry.totalQuestions) unlocks.push('perfect-round');
  if (progress.bestStreak >= 3) unlocks.push('streak-master');
  if ((bibleStats?.correctAnswers ?? 0) >= 10) unlocks.push('bible-scholar');
  if (
    (entry.gameId === 'bible-a-z' || entry.gameId === 'dont-say-yes-or-no') &&
    entry.score > 0
  ) unlocks.push('quick-thinker');
  if (progress.bestDailyStreak >= 3) unlocks.push('consistency-champion');
  if (progress.bestDailyStreak >= 7) unlocks.push('seven-day-streak');
  if (entry.challengeId) unlocks.push('challenge-master');
  if (completedGameIds.size >= 4) unlocks.push('explorer');

  return {
    ...progress,
    gameHistory,
    personalBests,
    categoryStats,
    unlockedAchievementIds: [...new Set([...progress.unlockedAchievementIds, ...unlocks])],
  };
}

export function calculateRoundRewards(
  progress: PlayerProgress,
  run: {
    type: RunType;
    id: string;
    weekKey: string;
    today: string;
    previousDay: string;
    correctAnswers: number;
    totalQuestions: number;
    bestQuestionStreak: number;
    answers: RoundAnswer[];
    questions: RoundQuestion[];
  },
): {
  progress: PlayerProgress;
  xpEarned: number;
  completedMissionIds: string[];
  completedStoryQuest: boolean;
  completedEvent: boolean;
} {
  const accuracy = run.totalQuestions > 0 ? run.correctAnswers / run.totalQuestions : 0;
  const questionsById = new Map(run.questions.map(question => [question.id, question]));
  const correctNaijaAnswers = run.answers.filter(answer => (
    answer.isCorrect && questionsById.get(answer.questionId)?.category === 'nigerian_culture'
  )).length;
  const missionConditions: Record<string, boolean> = {
    'finish-a-round': run.totalQuestions > 0,
    'three-correct': run.correctAnswers >= 3,
    'naija-correct': correctNaijaAnswers >= 2,
    'daily-five': run.type === 'daily' && run.totalQuestions === 5,
  };
  const currentMissionIds = progress.dailyMissionDate === run.today
    ? progress.completedDailyMissionIds
    : [];
  const newlyCompletedMissionIds = Object.entries(missionConditions)
    .filter(([id, complete]) => complete && !currentMissionIds.includes(id))
    .map(([id]) => id);
  const missionRewards: Record<string, number> = {
    'finish-a-round': 10,
    'three-correct': 15,
    'naija-correct': 20,
    'daily-five': 10,
  };
  const isStoryQuestComplete = run.type === 'story' && accuracy >= 0.6
    && !progress.completedStoryQuestIds.includes(run.id);
  const isEventComplete = run.type === 'event'
    && !(progress.completedEventWeek === run.weekKey && progress.completedEventId === run.id);
  const playStreak = progress.lastPlayedDate === run.today
    ? progress.currentDailyStreak
    : progress.lastPlayedDate === run.previousDay
      ? progress.currentDailyStreak + 1
      : 1;
  const streakBonus = progress.lastPlayedDate !== run.today && playStreak === 3 ? 10 : 0;
  const missionXp = newlyCompletedMissionIds.reduce((total, id) => total + (missionRewards[id] ?? 0), 0);
  const storyXp = isStoryQuestComplete ? 25 : 0;
  const eventXp = isEventComplete ? 20 : 0;
  const xpEarned = calculateRoundXp(run.correctAnswers, run.totalQuestions)
    + missionXp + storyXp + eventXp + streakBonus;

  return {
    progress: {
      ...progress,
      xp: progress.xp + xpEarned,
      gamesPlayed: progress.gamesPlayed + 1,
      bestAccuracy: Math.max(progress.bestAccuracy, Math.round(accuracy * 100)),
      bestStreak: Math.max(progress.bestStreak, run.bestQuestionStreak),
      currentDailyStreak: playStreak,
      bestDailyStreak: Math.max(progress.bestDailyStreak, playStreak),
      lastPlayedDate: run.today,
      dailyMissionDate: run.today,
      completedDailyMissionIds: [...new Set([...currentMissionIds, ...newlyCompletedMissionIds])],
      completedStoryQuestIds: isStoryQuestComplete
        ? [...new Set([...progress.completedStoryQuestIds, run.id])]
        : progress.completedStoryQuestIds,
      completedEventId: isEventComplete ? run.id : progress.completedEventId,
      completedEventWeek: isEventComplete ? run.weekKey : progress.completedEventWeek,
    },
    xpEarned,
    completedMissionIds: [...new Set([...currentMissionIds, ...newlyCompletedMissionIds])],
    completedStoryQuest: isStoryQuestComplete,
    completedEvent: isEventComplete,
  };
}
