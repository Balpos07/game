/** Where older versions kept everything, for the whole device. Read once, for quests only, then removed. */
export const LEGACY_PROGRESS_KEY = 'trivia-quest-player-progress';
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
  /** Questions missed in the round, with their answers. */
  missed?: { itemId: string; prompt: string; correctAnswer: string; explanation?: string }[];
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
  /** An uploaded photo, shown instead of the avatar. */
  photo?: string;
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

/** The part of the progress that is still kept on the device. */
export type QuestProgress = Pick<
  PlayerProgress,
  'dailyMissionDate' | 'completedDailyMissionIds' | 'completedStoryQuestIds' | 'completedEventId' | 'completedEventWeek'
>;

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

export const questProgressKey = (uid: string | null): string => `unpack-quests:${uid ?? 'guest'}`;

/** Reads saved quests, ignoring anything missing or damaged. */
export function parseQuestProgress(saved: string | null): QuestProgress {
  let value: Partial<Record<keyof QuestProgress, unknown>> = {};
  try {
    const parsed: unknown = saved ? JSON.parse(saved) : null;
    if (parsed && typeof parsed === 'object') value = parsed;
  } catch {
    // Damaged: start again.
  }
  const text = (field: unknown) => (typeof field === 'string' ? field : '');
  const ids = (field: unknown) => (Array.isArray(field) ? field.filter((id): id is string => typeof id === 'string') : []);
  return {
    dailyMissionDate: text(value.dailyMissionDate),
    completedDailyMissionIds: ids(value.completedDailyMissionIds),
    completedStoryQuestIds: ids(value.completedStoryQuestIds),
    completedEventId: text(value.completedEventId),
    completedEventWeek: text(value.completedEventWeek),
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
