import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
} from 'firebase/firestore';
import { getFirebaseAuth, getFirebaseDb } from './firebase';

async function trackGameEvent(
  uid: string,
  event: 'score_submitted' | 'challenge_created' | 'challenge_joined',
  details: Record<string, string | number | boolean> = {},
): Promise<void> {
  const db = getFirebaseDb();
  if (!db || getFirebaseAuth()?.currentUser?.uid !== uid) return;
  await addDoc(collection(db, 'gameEvents'), {
    uid,
    event,
    ...details,
    createdAt: Date.now(),
  });
}

export type ScoreSubmission = {
  uid: string;
  name: string;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  date: number;
  challengeId?: string;
  gameId?: string;
};

export async function submitScoreToFirebase(submission: ScoreSubmission): Promise<{ success: boolean; error?: string }> {
  // Legacy Firebase score storage. Ranked rounds must be submitted through POST /sessions/{id}/submit.
  // Return an explicit error so callers never claim a server result was saved.
  return {
    success: false,
    error: 'This round must be submitted through the UNPACK backend session.',
  };
  /*
  const db = getFirebaseDb();
  if (!db) {
    return { success: false, error: 'Firebase not configured' };
  }

  const auth = getFirebaseAuth();
  if (!auth?.currentUser || auth.currentUser.uid !== submission.uid) {
    return { success: false, error: 'Sign in to save scores to the leaderboard.' };
  }

  const today = new Date().toISOString().slice(0, 10);
  const entry = {
    uid: submission.uid,
    name: submission.name || 'Anonymous Player',
    score: submission.score,
    correctAnswers: submission.correctAnswers,
    totalQuestions: submission.totalQuestions,
    date: Date.now(),
    gameId: submission.gameId ?? 'trivia-sprint',
  };

  try {
    // 1. If it's a friend challenge score
    if (submission.challengeId) {
      const scoreRef = doc(db, 'challenges', submission.challengeId, 'scores', submission.uid);
      const currentScore = await getDoc(scoreRef);
      if (!currentScore.exists() || (currentScore.data().score ?? 0) < submission.score) {
        await setDoc(scoreRef, entry);
      }
      void trackGameEvent(submission.uid, 'score_submitted', {
        gameId: entry.gameId,
        score: entry.score,
        challenge: true,
      }).catch(error => console.warn('Could not track game event:', error));
      return { success: true };
    }

    // 2. Global Daily Leaderboard score
    const dailyScoreRef = doc(db, 'leaderboard', `${submission.uid}_${today}`);
    const existingSnap = await getDoc(dailyScoreRef);
    if (!existingSnap.exists() || (existingSnap.data()?.score ?? 0) < submission.score) {
      await setDoc(dailyScoreRef, entry);
    }
    void trackGameEvent(submission.uid, 'score_submitted', {
      gameId: entry.gameId,
      score: entry.score,
      challenge: false,
    }).catch(error => console.warn('Could not track game event:', error));

    return { success: true };
  } catch (err: unknown) {
    console.warn('Score submission error:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Failed to submit score' };
  }
  */
}

