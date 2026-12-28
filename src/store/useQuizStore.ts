import { create } from 'zustand';
import { QuizState, Question, DifficultyLevel } from '../types/quiz';

const getBasePoints = (difficulty: DifficultyLevel): number => {
  switch (difficulty) {
    case 'easy': return 100;
    case 'medium': return 200;
    case 'hard': return 300;
    case 'expert': return 400;
    default: return 100;
  }
};

export const useQuizStore = create<QuizState>((set) => ({
  questions: [],
  currentQuestionIndex: 0,
  score: 0,
  correctAnswersCount: 0,
  currentStreak: 0,
  bestStreak: 0,
  status: 'idle',
  competition: null,
  run: null,
  answers: [],
  lifelines: { fiftyFiftyUsed: false, addTimeUsed: false },

  startQuiz: (questions: Question[], run = null) => set({
    questions,
    currentQuestionIndex: 0,
    score: 0,
    correctAnswersCount: 0,
    currentStreak: 0,
    bestStreak: 0,
    status: 'playing',
    competition: null,
    run,
    answers: [],
    lifelines: { fiftyFiftyUsed: false, addTimeUsed: false },
  }),

  loadServerRound: (questions) => set({
    questions,
    currentQuestionIndex: 0,
    score: 0,
    correctAnswersCount: 0,
    currentStreak: 0,
    bestStreak: 0,
    status: 'playing',
    answers: [],
    lifelines: { fiftyFiftyUsed: false, addTimeUsed: false },
  }),

  applyServerResult: (result) => set((state) => {
    const graded = new Map(result.items.map(item => [item.itemId, item]));
    return {
      questions: state.questions.map(question => {
        const item = graded.get(question.id);
        return item
          ? { ...question, correct_option_index: item.correctChoiceIndex, explanation: item.explanation ?? '' }
          : question;
      }),
      answers: state.answers.map(answer => {
        const item = graded.get(answer.questionId);
        return item ? { ...answer, isCorrect: item.correct, pointsEarned: item.points.total } : answer;
      }),
      score: result.score,
      correctAnswersCount: result.correctAnswers,
      bestStreak: result.bestStreak,
    };
  }),

  setCompetition: (competition) => set({ competition }),

  submitAnswer: (questionId, selectedOptionIndex, timeRemainingSecs, totalTimeLimitSecs) => set((state) => {
    const question = state.questions.find(q => q.id === questionId);
    if (!question) return state;
    if (selectedOptionIndex < -1 || selectedOptionIndex >= question.options.length) return state;

    const isCorrect = selectedOptionIndex === question.correct_option_index;
    const basePoints = getBasePoints(question.difficulty);
    const safeTimeRemaining = Math.max(0, Math.min(timeRemainingSecs, totalTimeLimitSecs));
    
    // Scoring Logic: Points Earned = Base Points * SpeedMultiplier * ComboMultiplier
    let pointsEarned = 0;
    const newStreak = isCorrect ? state.currentStreak + 1 : 0;

    if (isCorrect) {
      const speedMultiplier = 1 + (safeTimeRemaining / totalTimeLimitSecs);
      
      // Combo multiplier: 1.2x for streak of 3+, 1.5x for streak of 5+
      let comboMultiplier = 1;
      if (newStreak >= 5) comboMultiplier = 1.5;
      else if (newStreak >= 3) comboMultiplier = 1.2;

      pointsEarned = Math.round(basePoints * speedMultiplier * comboMultiplier);
    }

    const responseTimeMs = (totalTimeLimitSecs - safeTimeRemaining) * 1000;

    return {
      answers: [
        ...state.answers,
        { questionId, selectedOptionIndex, isCorrect, responseTimeMs, pointsEarned }
      ],
      score: state.score + pointsEarned,
      correctAnswersCount: state.correctAnswersCount + (isCorrect ? 1 : 0),
      currentStreak: newStreak,
      bestStreak: Math.max(state.bestStreak, newStreak),
    };
  }),

  nextQuestion: () => set((state) => {
    const nextIndex = state.currentQuestionIndex + 1;
    if (nextIndex >= state.questions.length) {
      return { status: 'finished' };
    }
    return { currentQuestionIndex: nextIndex };
  }),

  activateFiftyFifty: () => set((state) => ({
    lifelines: { ...state.lifelines, fiftyFiftyUsed: true }
  })),

  activateAddTime: () => set((state) => ({
    lifelines: { ...state.lifelines, addTimeUsed: true }
  })),

  resetQuiz: () => set({
    questions: [],
    currentQuestionIndex: 0,
    score: 0,
    correctAnswersCount: 0,
    currentStreak: 0,
    bestStreak: 0,
    status: 'idle',
    competition: null,
    run: null,
    answers: [],
    lifelines: { fiftyFiftyUsed: false, addTimeUsed: false },
  }),
}));
