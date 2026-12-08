import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import { submitScoreToFirebase } from '@/lib/gameServices';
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
};

export type ChallengeScoreSync = {
  status: 'idle' | 'pending' | 'saved' | 'error';
  message: string | null;
};

export function useGameProgress({ gameId, title, category }: GameProgressOptions) {
  const { user, loading: authLoading } = useAuth();
  const { progress, setProgress, ready } = usePlayerProgress(user?.uid ?? null, authLoading);
  const recorded = useRef(false);
  const [challengeScoreSync, setChallengeScoreSync] = useState<ChallengeScoreSync>({
    status: 'idle',
    message: null,
  });

  const submitChallengeScore = useCallback((
    score: number,
    correctAnswers: number,
    totalQuestions: number,
    challengeId?: string,
  ) => {
    if (!challengeId) return;
    if (!user || user.isAnonymous) {
      setChallengeScoreSync({
        status: 'error',
        message: 'Sign in with an account to save your friend-challenge result.',
      });
      return;
    }

    setChallengeScoreSync({ status: 'pending', message: 'Saving your challenge result…' });
    void submitScoreToFirebase({
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'Player',
      score,
      correctAnswers,
      totalQuestions,
      date: Date.now(),
      challengeId,
      gameId,
    }).then(result => {
      if (!result.success) throw new Error(result.error ?? 'Challenge score could not be saved.');
      setChallengeScoreSync({ status: 'saved', message: 'Your result is saved to this friend challenge.' });
    }).catch((error: unknown) => {
      setChallengeScoreSync({
        status: 'error',
        message: error instanceof Error ? error.message : 'Challenge score could not be saved.',
      });
    });
  }, [gameId, user]);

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
    submitChallengeScore(
      result.score,
      result.correctAnswers,
      result.totalQuestions,
      result.challengeId,
    );
    return rewards.xpEarned;
  }, [category, gameId, progress, ready, setProgress, submitChallengeScore, title]);

  const saveParticipationResult = useCallback((score: number, challengeId?: string) => {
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
    submitChallengeScore(score, 0, 0, challengeId);
    return rewards.xpEarned;
  }, [category, gameId, progress, ready, setProgress, submitChallengeScore, title]);

  const resetRecordGuard = useCallback(() => {
    recorded.current = false;
    setChallengeScoreSync({ status: 'idle', message: null });
  }, []);

  return {
    progress,
    setProgress,
    ready,
    challengeScoreSync,
    submitChallengeScore,
    saveScoredResult,
    saveParticipationResult,
    resetRecordGuard,
  };
}
