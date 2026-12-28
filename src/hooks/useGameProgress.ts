import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import {
  ensureGuestSession,
  startSession,
  submitSession,
  type SessionAnswer,
  type StartedSession,
  type SubmitSessionResult,
} from '@/lib/api';
import {
  calculateParticipationRewards,
  calculateRoundRewards,
  getLocalDateKey,
  getPreviousLocalDateKey,
  getWeekKey,
  recordGameResult,
  type RoundAnswer,
} from '@/lib/playerProgress';

type GameProgressOptions = {
  gameId: string;
  title: string;
  category: string;
};

type ScoredGameResult = {
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  bestStreak: number;
  answers: RoundAnswer[];
  challengeId?: string;
  sessionAnswers?: SessionAnswer[];
};

export type ChallengeScoreSync = {
  status: 'idle' | 'pending' | 'saved' | 'error';
  message: string | null;
};

export function useGameProgress({ gameId, title, category }: GameProgressOptions) {
  const { user, loading: authLoading } = useAuth();
  const { progress, setProgress, ready } = usePlayerProgress(user?.uid ?? null, authLoading);
  const recorded = useRef(false);
  const activeSessionRef = useRef<StartedSession | null>(null);
  const [challengeScoreSync, setChallengeScoreSync] = useState<ChallengeScoreSync>({
    status: 'idle',
    message: null,
  });

  const beginSession = useCallback(async (
    options: { mode?: 'ranked' | 'practice'; challengeId?: string } = {},
  ): Promise<StartedSession | null> => {
    try {
      if (!user) {
        await ensureGuestSession();
      }
      const session = await startSession(gameId, {
        mode: options.mode ?? 'ranked',
        challengeId: options.challengeId,
      });
      activeSessionRef.current = session;
      return session;
    } catch (error) {
      activeSessionRef.current = null;
      console.warn(`Could not start backend session for ${gameId}:`, error);
      return null;
    }
  }, [gameId, user]);

  const submitBackendSession = useCallback(async (
    sessionAnswers: SessionAnswer[],
    challengeId?: string,
  ): Promise<SubmitSessionResult | null> => {
    const session = activeSessionRef.current;
    if (!session) {
      if (challengeId) {
        setChallengeScoreSync({
          status: 'error',
          message: 'Saved locally — backend session was unavailable for this round.',
        });
      }
      return null;
    }

    setChallengeScoreSync({
      status: 'pending',
      message: challengeId ? 'Saving your challenge result…' : 'Saving your round to the server…',
    });

    try {
      const result = await submitSession(session.sessionId, sessionAnswers);
      activeSessionRef.current = null;
      setProgress(current => ({
        ...current,
        xp: Math.max(current.xp, result.progress.xp),
        currentDailyStreak: result.progress.currentStreak,
        bestDailyStreak: Math.max(current.bestDailyStreak, result.progress.longestStreak),
      }));
      setChallengeScoreSync({
        status: 'saved',
        message: challengeId
          ? 'Your result is saved to this friend challenge.'
          : result.leaderboard.eligible
            ? 'Score saved to the leaderboard!'
            : 'Progress saved to your profile.',
      });
      return result;
    } catch (error: unknown) {
      const message = error instanceof Error
        ? error.message
        : 'Round could not be submitted to the backend.';
      setChallengeScoreSync({ status: 'error', message });
      return null;
    }
  }, [setProgress]);

  const submitChallengeScore = useCallback((
    _score: number,
    _correctAnswers: number,
    _totalQuestions: number,
    challengeId?: string,
    sessionAnswers?: SessionAnswer[],
  ) => {
    if (!challengeId) return;
    if (!user || user.isAnonymous) {
      setChallengeScoreSync({
        status: 'error',
        message: 'Sign in with an account to save your friend-challenge result.',
      });
      return;
    }

    void submitBackendSession(sessionAnswers ?? [], challengeId);
  }, [submitBackendSession, user]);

  const saveScoredResult = useCallback((result: ScoredGameResult) => {
    if (!ready) throw new Error('Player progress is still loading.');
    if (recorded.current) return 0;
    recorded.current = true;

    const now = new Date();
    const today = getLocalDateKey(now);
    const rewards = calculateRoundRewards(progress, {
      type: 'standard',
      id: gameId,
      weekKey: getWeekKey(now),
      today,
      previousDay: getPreviousLocalDateKey(now),
      correctAnswers: result.correctAnswers,
      totalQuestions: result.totalQuestions,
      bestQuestionStreak: result.bestStreak,
      answers: result.answers,
      questions: result.answers.map(answer => ({ id: answer.questionId, category })),
    });
    setProgress(recordGameResult(rewards.progress, {
      gameId,
      title,
      category,
      score: result.score,
      correctAnswers: result.correctAnswers,
      totalQuestions: result.totalQuestions,
      xpEarned: rewards.xpEarned,
      challengeId: result.challengeId,
    }));

    if (result.sessionAnswers && activeSessionRef.current) {
      void submitBackendSession(result.sessionAnswers, result.challengeId);
    } else if (result.challengeId) {
      submitChallengeScore(
        result.score,
        result.correctAnswers,
        result.totalQuestions,
        result.challengeId,
        result.sessionAnswers,
      );
    }
    return rewards.xpEarned;
  }, [category, gameId, progress, ready, setProgress, submitBackendSession, submitChallengeScore, title]);

  const saveParticipationResult = useCallback((
    score: number,
    challengeId?: string,
    sessionAnswers?: SessionAnswer[],
  ) => {
    if (!ready) throw new Error('Player progress is still loading.');
    if (recorded.current) return 0;
    recorded.current = true;

    const now = new Date();
    const rewards = calculateParticipationRewards(progress, {
      today: getLocalDateKey(now),
      previousDay: getPreviousLocalDateKey(now),
      xpEarned: 15,
    });
    setProgress(recordGameResult(rewards.progress, {
      gameId,
      title,
      category,
      score,
      correctAnswers: 0,
      totalQuestions: 0,
      xpEarned: rewards.xpEarned,
      challengeId,
    }));

    if (sessionAnswers && activeSessionRef.current) {
      void submitBackendSession(sessionAnswers, challengeId);
    } else if (challengeId) {
      submitChallengeScore(score, 0, 0, challengeId, sessionAnswers);
    }
    return rewards.xpEarned;
  }, [category, gameId, progress, ready, setProgress, submitBackendSession, submitChallengeScore, title]);

  const resetRecordGuard = useCallback(() => {
    recorded.current = false;
    activeSessionRef.current = null;
    setChallengeScoreSync({ status: 'idle', message: null });
  }, []);

  return {
    progress,
    setProgress,
    ready,
    challengeScoreSync,
    beginSession,
    submitBackendSession,
    submitChallengeScore,
    saveScoredResult,
    saveParticipationResult,
    resetRecordGuard,
  };
}
