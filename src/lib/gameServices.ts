import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  arrayUnion,
  increment,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { getFirebaseDb } from './firebase';

export type ScoreSubmission = {
  uid: string;
  name: string;
  score: number;
  correctAnswers: number;
  totalQuestions: number;
  date: number;
  challengeId?: string;
};

export async function submitScoreToFirebase(submission: ScoreSubmission): Promise<{ success: boolean; error?: string }> {
  const db = getFirebaseDb();
  if (!db) {
    return { success: false, error: 'Firebase not configured' };
  }

  const today = new Date().toISOString().slice(0, 10);
  const entry = {
    uid: submission.uid,
    name: submission.name || 'Anonymous Player',
    score: submission.score,
    correctAnswers: submission.correctAnswers,
    totalQuestions: submission.totalQuestions,
    date: Date.now(),
    verified: true,
  };

  try {
    // 1. If it's a friend challenge score
    if (submission.challengeId) {
      const scoreRef = doc(db, 'challenges', submission.challengeId, 'scores', submission.uid);
      await setDoc(scoreRef, entry, { merge: true });
      return { success: true };
    }

    // 2. Global Daily Leaderboard score
    const dailyScoreRef = doc(db, 'leaderboard', `${submission.uid}_${today}`);
    const existingSnap = await getDoc(dailyScoreRef);
    if (!existingSnap.exists() || (existingSnap.data()?.score ?? 0) < submission.score) {
      await setDoc(dailyScoreRef, entry);
    }

    // 3. If user is in a crew, submit to crew daily board
    const profileRef = doc(db, 'profiles', submission.uid);
    const profileSnap = await getDoc(profileRef);
    const crewId = profileSnap.data()?.crewId;
    if (crewId && typeof crewId === 'string') {
      const crewScoreRef = doc(db, 'crews', crewId, 'dailyScores', `${submission.uid}_${today}`);
      await setDoc(crewScoreRef, entry, { merge: true });
    }

    return { success: true };
  } catch (err: unknown) {
    console.warn('Score submission error:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Failed to submit score' };
  }
}

export async function createFriendChallenge(ownerUid: string, questionIds: string[], category: string = 'mixed') {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase not configured');

  const randomHex = Math.random().toString(36).substring(2, 10).toUpperCase();
  const challengeId = `CHAL-${Date.now()}-${randomHex}`;
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;

  await setDoc(doc(db, 'challenges', challengeId), {
    ownerUid,
    questionIds,
    category,
    participantUids: [ownerUid],
    status: 'open',
    code: randomHex,
    createdAt: Date.now(),
    expiresAt,
  });

  return { challengeId, code: randomHex, expiresAt };
}

export async function joinFriendChallenge(uid: string, code: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error('Firebase not configured');

  const cleanCode = code.trim().toUpperCase();
  const challengesRef = collection(db, 'challenges');
  const snap = await getDocs(challengesRef);
  const foundDoc = snap.docs.find(d => d.data().code === cleanCode || d.id === cleanCode);

  if (!foundDoc) {
    throw new Error('Challenge code not found.');
  }

  const data = foundDoc.data();
  if (data.expiresAt < Date.now()) {
    throw new Error('This challenge has expired.');
  }

  if (!data.participantUids.includes(uid)) {
    await updateDoc(doc(db, 'challenges', foundDoc.id), {
      participantUids: arrayUnion(uid),
    });
  }

  return { challengeId: foundDoc.id, questionIds: data.questionIds as string[] };
}
