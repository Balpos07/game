import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  arrayUnion,
  writeBatch,
  getDocs,
  query,
  where,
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

export const CHALLENGE_GAME_IDS = [
  'trivia-sprint',
  'who-am-i',
  'is-it-biblical',
  'bible-or-bluff',
  'bible-a-z',
  'no-yes-or-no',
  'explain-in-30',
  'complete-scripture',
  'what-would-you-do',
  'ten-second-debate',
  'quick-fire',
  'would-you-rather',
  'complete-the-statement',
  'fact-or-fiction',
  'hot-takes',
  'guess-the-word',
  'one-minute-challenge',
] as const;

export type ChallengeGameId = (typeof CHALLENGE_GAME_IDS)[number];

export type RecentFriendChallenge = {
  challengeId: string;
  gameId: ChallengeGameId;
  itemIds: string[];
  createdAt: number;
  expiresAt: number;
  scores: {
    uid: string;
    name: string;
    score: number;
    correctAnswers: number;
    totalQuestions: number;
    date: number;
  }[];
};

export async function getRecentFriendChallenges(uid: string): Promise<RecentFriendChallenge[]> {
  const db = getFirebaseDb();
  if (!db) throw new Error('The challenge history is unavailable because Firebase is not configured.');

  const snapshot = await getDocs(query(
    collection(db, 'challenges'),
    where('participantUids', 'array-contains', uid),
  ));
  const challenges = snapshot.docs.map(document => {
    const data = document.data();
    if (
      typeof data.gameId !== 'string'
      || !CHALLENGE_GAME_IDS.includes(data.gameId as ChallengeGameId)
      || !Array.isArray(data.itemIds)
      || data.itemIds.length === 0
      || !data.itemIds.every((itemId: unknown) => typeof itemId === 'string')
      || typeof data.createdAt !== 'number'
      || !Number.isFinite(data.createdAt)
      || typeof data.expiresAt !== 'number'
      || !Number.isFinite(data.expiresAt)
    ) {
      throw new Error('A saved friend challenge contains invalid data.');
    }

    return {
      challengeId: document.id,
      gameId: data.gameId as ChallengeGameId,
      itemIds: data.itemIds as string[],
      createdAt: data.createdAt,
      expiresAt: data.expiresAt,
    };
  }).sort((left, right) => right.createdAt - left.createdAt).slice(0, 5);

  return Promise.all(challenges.map(async challenge => {
    const scoreSnapshots = await getDocs(collection(db, 'challenges', challenge.challengeId, 'scores'));
    const scores = scoreSnapshots.docs.map(scoreDocument => {
      const score = scoreDocument.data();
      if (
        typeof score.uid !== 'string'
        || typeof score.name !== 'string'
        || typeof score.score !== 'number'
        || typeof score.correctAnswers !== 'number'
        || typeof score.totalQuestions !== 'number'
        || typeof score.date !== 'number'
      ) {
        throw new Error('A saved friend challenge score contains invalid data.');
      }

      return {
        uid: score.uid,
        name: score.name,
        score: score.score,
        correctAnswers: score.correctAnswers,
        totalQuestions: score.totalQuestions,
        date: score.date,
      };
    }).sort((left, right) => right.score - left.score);

    return { ...challenge, scores };
  }));
}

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

export async function createFriendChallenge(
  ownerUid: string,
  gameId: ChallengeGameId,
  itemIds: string[],
) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase not configured');
  if (getFirebaseAuth()?.currentUser?.uid !== ownerUid) {
    throw new Error('Sign in with the account creating this challenge.');
  }
  if (!CHALLENGE_GAME_IDS.includes(gameId)) throw new Error('Choose a supported game mode.');
  if (
    itemIds.length === 0
    || itemIds.length > 26
    || itemIds.some(itemId => typeof itemId !== 'string' || itemId.length === 0 || itemId.length > 100)
    || new Set(itemIds).size !== itemIds.length
  ) {
    throw new Error('The challenge needs a valid set of unique game prompts.');
  }

  const challengeRef = doc(collection(db, 'challenges'));
  const challengeId = challengeRef.id;
  const code = challengeId.toUpperCase();
  const createdAt = Date.now();
  const expiresAt = createdAt + 7 * 24 * 60 * 60 * 1000;
  const challenge = {
    ownerUid,
    gameId,
    itemIds,
    participantUids: [ownerUid],
    status: 'open',
    code,
    createdAt,
    expiresAt,
  };
  const batch = writeBatch(db);
  batch.set(challengeRef, challenge);
  batch.set(doc(db, 'challengeCodes', code), {
    challengeId,
    gameId,
    itemIds,
    ownerUid,
    expiresAt,
  });
  await batch.commit();
  void trackGameEvent(ownerUid, 'challenge_created', { gameId, itemCount: itemIds.length })
    .catch(error => console.warn('Could not track game event:', error));

  return { challengeId, code, gameId, itemIds, expiresAt };
}

export async function joinFriendChallenge(uid: string, code: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase not configured');
  if (getFirebaseAuth()?.currentUser?.uid !== uid) {
    throw new Error('Sign in to your account before joining a friend challenge.');
  }

  const cleanCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{20}$/.test(cleanCode)) throw new Error('Enter the 20-character challenge code.');
  const codeSnapshot = await getDoc(doc(db, 'challengeCodes', cleanCode));

  if (!codeSnapshot.exists()) {
    throw new Error('Challenge code not found.');
  }

  const data = codeSnapshot.data();
  if (
    typeof data.challengeId !== 'string'
    || typeof data.gameId !== 'string'
    || !CHALLENGE_GAME_IDS.includes(data.gameId as ChallengeGameId)
    || !Array.isArray(data.itemIds)
    || !data.itemIds.every((itemId: unknown) => typeof itemId === 'string')
  ) {
    throw new Error('This challenge contains invalid game data.');
  }
  if (typeof data.expiresAt !== 'number' || data.expiresAt < Date.now()) {
    throw new Error('This challenge has expired.');
  }

  const challengeRef = doc(db, 'challenges', data.challengeId);
  if (data.ownerUid !== uid) {
    await updateDoc(challengeRef, {
      participantUids: arrayUnion(uid),
    });
    void trackGameEvent(uid, 'challenge_joined', { gameId: data.gameId })
      .catch(error => console.warn('Could not track game event:', error));
  }

  return {
    challengeId: data.challengeId,
    gameId: data.gameId as ChallengeGameId,
    itemIds: data.itemIds as string[],
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : '',
    expiresAt: data.expiresAt,
  };
}
