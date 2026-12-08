import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { DEFAULT_TRIVIA_QUESTIONS } from '@/data/questions';
import { getFirebaseDb } from '@/lib/firebase';
import type { Question } from '@/types/quiz';

export function useQuestionBank() {
  const [questions, setQuestions] = useState(DEFAULT_TRIVIA_QUESTIONS);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) {
      const timer = setTimeout(() => setReady(true), 0);
      return () => clearTimeout(timer);
    }

    return onSnapshot(collection(db, 'questions'), snapshot => {
      const questionsById = new Map(DEFAULT_TRIVIA_QUESTIONS.map(question => [question.id, question]));
      snapshot.docs.forEach(document => {
        const question = { ...document.data(), id: document.id } as Question;
        questionsById.set(question.id, question);
      });
      setQuestions([...questionsById.values()]);
      setError(null);
      setReady(true);
    }, error => {
      console.warn('Question bank error:', error);
      setError('Online questions are unavailable. You can keep playing with the built-in question pack.');
      setReady(true);
    });
  }, []);

  return { questions, ready, error };
}
