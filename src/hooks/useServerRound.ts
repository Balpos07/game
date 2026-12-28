import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import {
  ApiError,
  ensureGuestSession,
  startSession,
  submitSession,
  type BackendGameId,
  type SessionAnswer,
  type StartedSession,
  type SubmitSessionResult,
} from '@/lib/api';
import type { PlayerProgress } from '@/lib/playerProgress';

type Phase = 'loading' | 'playing' | 'marking' | 'done' | 'error';

/**
 * The life of one server round: start it, collect answers in `answersRef`,
 * send them, and save what came back. `record` adds the round to local
 * progress; the server's XP and streak are applied on top of it.
 */
export function useServerRound(
  gameId: BackendGameId,
  record: (graded: SubmitSessionResult, progress: PlayerProgress, now: Date) => PlayerProgress,
  /** Set for a friend challenge: the server then serves that challenge's items. */
  challengeId?: string,
) {
  const { user, loading: authLoading } = useAuth();
  const { setProgress, ready } = usePlayerProgress(user?.uid ?? null, authLoading);
  const { playFinished } = useSoundEffects();

  const [phase, setPhase] = useState<Phase>('loading');
  const [session, setSession] = useState<StartedSession | null>(null);
  const [result, setResult] = useState<SubmitSessionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canResend, setCanResend] = useState(false);

  const answersRef = useRef<SessionAnswer[]>([]);
  const attemptRef = useRef(0);
  const hasStartedRef = useRef(false);

  const start = useCallback(async () => {
    attemptRef.current += 1;
    const attempt = attemptRef.current;
    answersRef.current = [];
    setSession(null);
    setResult(null);
    setError(null);
    setCanResend(false);
    setPhase('loading');
    try {
      // A challenge needs a real account, so don't make a guest for one.
      if (!user && challengeId) throw new Error('Sign in to play a friend challenge.');
      if (!user) await ensureGuestSession();
      const started = await startSession(gameId, { mode: 'ranked', challengeId });
      if (attempt !== attemptRef.current) return;
      setSession(started);
      setPhase('playing');
    } catch (startError) {
      if (attempt !== attemptRef.current) return;
      setError(startError instanceof Error ? startError.message : 'The round could not be started.');
      setPhase('error');
    }
  }, [challengeId, gameId, user]);

  useEffect(() => {
    if (!ready || hasStartedRef.current) return;
    hasStartedRef.current = true;
    void start();
  }, [ready, start]);

  const send = async () => {
    if (!session) return;
    const attempt = attemptRef.current;
    setError(null);
    setCanResend(false);
    setPhase('marking');
    try {
      const graded = await submitSession(session.sessionId, answersRef.current);
      if (attempt !== attemptRef.current) return;
      const now = new Date();
      setProgress(current => {
        const recorded = record(graded, current, now);
        return {
          ...recorded,
          xp: Math.max(recorded.xp, graded.progress.xp),
          currentDailyStreak: graded.progress.currentStreak,
          bestDailyStreak: Math.max(recorded.bestDailyStreak, graded.progress.longestStreak),
        };
      });
      setResult(graded);
      setPhase('done');
      playFinished();
    } catch (submitError) {
      if (attempt !== attemptRef.current) return;
      setError(submitError instanceof Error ? submitError.message : 'Your answers could not be sent.');
      // Only worth repeating when the request may simply not have got through.
      setCanResend(!(submitError instanceof ApiError) || submitError.status === 0 || submitError.status >= 500);
      setPhase('error');
    }
  };

  return { phase, session, result, error, canResend, answersRef, start, send };
}
