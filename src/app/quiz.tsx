import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Share,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { useRouter } from 'expo-router';
import {
  X,
  Flame,
  Zap,
  Clock,
  CheckCircle2,
  XCircle,
  ChevronRight,
  Trophy,
  RotateCcw,
  Home,
  Award,
  Share2,
  Swords,
  Target,
  Pause,
} from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING, TABULAR_NUMS } from '@/constants/theme';
import {
  ConfirmModal,
  GameBriefingCard,
  GameButton,
  QuestionSlide,
  ResultsCelebration,
  ScorePopup,
  ShakeView,
  TimerBar,
} from '@/components/ui';
import { useQuizStore } from '@/store/useQuizStore';
import { useTimer } from '@/hooks/useTimer';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import { DEFAULT_TRIVIA_QUESTIONS } from '@/data/questions';
import {
  getQuestionCategoryLabel,
  SERVER_TRIVIA_RUN,
  type Question,
  type QuestionCategory,
  type QuizAnswer,
} from '@/types/quiz';
import {
  ApiError,
  ensureGuestSession,
  requestFiftyFifty,
  startSession,
  submitSession,
  type ServedItem,
  type SessionAnswer,
} from '@/lib/api';
import {
  calculateRoundRewards,
  getLocalDateKey,
  getPreviousLocalDateKey,
  getWeekKey,
  recordGameResult,
  XP_PER_LEVEL,
  type PlayerProgress,
} from '@/lib/playerProgress';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { ChallengeResultsPanel } from '@/components/games/GameFrame';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const DIFFICULTY_CONFIG = {
  easy: { color: '#34A853', bg: '#E6F4EA', label: 'EASY' },
  medium: { color: '#FA7B17', bg: '#FFF3E0', label: 'MEDIUM' },
  hard: { color: '#EA4335', bg: '#FEECEB', label: 'HARD' },
  expert: { color: '#7B1FA2', bg: '#F3E5F5', label: 'EXPERT' },
};

/** How long the player waits for 50/50 before the clock starts again. */
const FIFTY_FIFTY_TIMEOUT_MS = 10_000;

/** A question from the server. It has no answer yet: that comes with the results. */
function toQuestion(item: ServedItem): Question {
  return {
    id: item.id,
    category: (item.category ?? 'technology') as QuestionCategory,
    difficulty: item.difficulty,
    question_text: item.prompt,
    code_snippet: item.codeSnippet,
    hint_emoji: item.hintEmoji,
    options: item.options ?? [],
    explanation: '',
    time_limit_seconds: item.timeLimitSec,
  };
}

export default function QuizScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 420;
  const { user, loading: authLoading } = useAuth();
  const { progress, setProgress } = usePlayerProgress(user?.uid ?? null, authLoading);
  const { playClick, playCorrect, playWrong, playStreak, playTick, playFinished } = useSoundEffects();

  const {
    questions,
    currentQuestionIndex,
    score,
    correctAnswersCount,
    currentStreak,
    bestStreak,
    status,
    competition,
    answers,
    lifelines,
    run,
    submitAnswer,
    nextQuestion,
    activateFiftyFifty,
    activateAddTime,
    startQuiz,
    loadServerRound,
    applyServerResult,
    resetQuiz,
  } = useQuizStore();

  // Standard rounds are played on the server: it picks the questions, runs 50/50 and grades
  // at the end, so nothing is marked right or wrong until the results. Daily, event, story,
  // and practice rounds still run on the phone with their own answers.
  const isServerRound = run?.type === 'standard';

  const currentQuestion = questions[currentQuestionIndex];
  const totalQuestions = questions.length;
  const questionTimeLimit = currentQuestion?.time_limit_seconds || 15;

  // Local state for answered status of current question
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [scoreSubmitted, setScoreSubmitted] = useState(false);
  const [submittingScore, setSubmittingScore] = useState(false);
  const [scoreSubmissionError, setScoreSubmissionError] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [earnedPointsDisplay, setEarnedPointsDisplay] = useState<number | null>(null);
  const [missedReviewExpanded, setMissedReviewExpanded] = useState(false);

  // Rewards & game-feel state
  const [earnedXp, setEarnedXp] = useState<number>(0);
  const [leveledUp, setLeveledUp] = useState<boolean>(false);
  const [newLevel, setNewLevel] = useState<number | undefined>(undefined);
  const [hasStartedRound, setHasStartedRound] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const [exitConfirmVisible, setExitConfirmVisible] = useState<boolean>(false);
  const [shakeTrigger, setShakeTrigger] = useState<number>(0);
  const [startingRound, setStartingRound] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [serverResultReady, setServerResultReady] = useState(false);
  const [savedMessage, setSavedMessage] = useState('Score saved to leaderboard!');
  const [canRetrySubmit, setCanRetrySubmit] = useState(false);
  const [fiftyFiftyLoading, setFiftyFiftyLoading] = useState(false);
  const [lifelineError, setLifelineError] = useState<string | null>(null);
  const activeSessionIdRef = useRef<string | null>(null);
  const resultsProcessed = useRef(false);
  /** Goes up when a round is started or left, so a late reply for an old round is ignored. */
  const roundAttemptRef = useRef(0);
  /** Seconds the +15s lifeline added to this question. */
  const addedSecondsRef = useRef(0);
  /** True while a dialog has the clock stopped. */
  const clockHeldRef = useRef(false);

  useEffect(() => {
    clockHeldRef.current = paused || exitConfirmVisible;
  }, [paused, exitConfirmVisible]);

  useEffect(() => () => {
    roundAttemptRef.current += 1;
  }, []);

  /** Gets a round from the server and starts the clock once its questions are in. */
  const startServerRound = async () => {
    roundAttemptRef.current += 1;
    const attempt = roundAttemptRef.current;
    activeSessionIdRef.current = null;
    setHasStartedRound(false);
    setServerResultReady(false);
    setStartError(null);
    setStartingRound(true);
    try {
      if (!user) await ensureGuestSession();
      const challengeId = useQuizStore.getState().competition?.challengeId;
      const started = await startSession('trivia-sprint', { mode: 'ranked', challengeId });
      if (attempt !== roundAttemptRef.current) return;
      activeSessionIdRef.current = started.sessionId;
      loadServerRound(started.items.map(toQuestion));
      setHasStartedRound(true);
    } catch (error) {
      if (attempt !== roundAttemptRef.current) return;
      console.warn('Could not start a trivia round:', error);
      setStartError(error instanceof Error ? error.message : 'The round could not be started.');
    } finally {
      if (attempt === roundAttemptRef.current) setStartingRound(false);
    }
  };
  const missedQuestionIds = useMemo(
    () => [...new Set(answers.filter(answer => !answer.isCorrect).map(answer => answer.questionId))],
    [answers],
  );
  const missedQuestions = useMemo(
    () => questions.filter(question => missedQuestionIds.includes(question.id)),
    [questions, missedQuestionIds],
  );

  // Timer handling
  const handleTimeExpire = () => {
    if (isAnswered || !currentQuestion) return;
    setIsAnswered(true);
    setSelectedOption(-1); // Timed out
    setShakeTrigger(count => count + 1);
    void playWrong();
    submitAnswer(currentQuestion.id, -1, 0, questionTimeLimit);
  };

  const { timeLeft, isRunning, startTimer, stopTimer, resetTimer, addTime } = useTimer(
    questionTimeLimit,
    handleTimeExpire
  );

  // Subtle countdown tick on final 3 seconds
  useEffect(() => {
    if (status === 'playing' && hasStartedRound && !paused && !isAnswered && timeLeft > 0 && timeLeft <= 3) {
      void playTick();
    }
  }, [hasStartedRound, isAnswered, paused, playTick, status, timeLeft]);

  // Initialize timer on question change (only once player starts round)
  useEffect(() => {
    if (status === 'playing' && currentQuestion) {
      setIsAnswered(false);
      setSelectedOption(null);
      setEliminatedOptions([]);
      setEarnedPointsDisplay(null);
      setLifelineError(null);
      addedSecondsRef.current = 0;
      resetTimer(currentQuestion.time_limit_seconds || 15);
      if (hasStartedRound && !paused) {
        startTimer();
      }
    }
  }, [currentQuestionIndex, status, hasStartedRound]);

  // Handle Answer Selection
  const handleSelectOption = (index: number) => {
    if (isAnswered || fiftyFiftyLoading || !currentQuestion) return;
    stopTimer();
    setIsAnswered(true);
    setSelectedOption(index);

    if (isServerRound) {
      playClick();
      // Time added by +15s is not time saved: count what the player really used.
      submitAnswer(currentQuestion.id, index, Math.max(0, timeLeft - addedSecondsRef.current), questionTimeLimit);
      return;
    }

    const isCorrect = index === currentQuestion.correct_option_index;
    if (isCorrect) {
      if (currentStreak + 1 >= 3) {
        void playStreak();
      } else {
        void playCorrect(currentStreak + 1);
      }
    } else {
      setShakeTrigger(count => count + 1);
      void playWrong();
    }

    submitAnswer(currentQuestion.id, index, timeLeft, questionTimeLimit);
  };

  // Find points earned from store for current answer
  useEffect(() => {
    if (isAnswered && currentQuestion) {
      const lastAnswer = answers.find(a => a.questionId === currentQuestion.id);
      if (lastAnswer) {
        setEarnedPointsDisplay(lastAnswer.pointsEarned);
      }
    }
  }, [isAnswered, answers, currentQuestion]);

  // Handle Fifty-Fifty Lifeline
  const handleServerFiftyFifty = async (itemId: string) => {
    const sessionId = activeSessionIdRef.current;
    if (!sessionId) return;
    const attempt = roundAttemptRef.current;
    setLifelineError(null);
    setFiftyFiftyLoading(true);
    stopTimer(); // the wait for the server isn't the player's time
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const { removedChoiceIndexes } = await Promise.race([
        requestFiftyFifty(sessionId, itemId),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('timeout')), FIFTY_FIFTY_TIMEOUT_MS);
        }),
      ]);
      if (attempt !== roundAttemptRef.current) return;
      activateFiftyFifty();
      setEliminatedOptions(removedChoiceIndexes);
    } catch (error) {
      if (attempt !== roundAttemptRef.current) return;
      if (error instanceof ApiError && error.code === 'LIFELINE_USED') {
        activateFiftyFifty();
        setLifelineError('50:50 was already used in this round.');
      } else {
        // Safe to try again: the server repeats the same two options for this question.
        setLifelineError('50:50 didn’t go through. Tap it to try again.');
      }
    } finally {
      if (timeout) clearTimeout(timeout);
      if (attempt === roundAttemptRef.current) {
        setFiftyFiftyLoading(false);
        if (!clockHeldRef.current) startTimer();
      }
    }
  };

  const handleFiftyFifty = () => {
    if (lifelines.fiftyFiftyUsed || fiftyFiftyLoading || isAnswered || !currentQuestion) return;
    playClick();
    if (isServerRound) {
      void handleServerFiftyFifty(currentQuestion.id);
      return;
    }
    activateFiftyFifty();

    const correctIndex = currentQuestion.correct_option_index;
    const incorrectIndices = currentQuestion.options
      .map((_, idx) => idx)
      .filter(idx => idx !== correctIndex);

    // Shuffle and pick 2 incorrect to eliminate
    const toEliminate = incorrectIndices.sort(() => 0.5 - Math.random()).slice(0, 2);
    setEliminatedOptions(toEliminate);
  };

  // Handle Add Time Lifeline
  const handleAddTime = () => {
    if (lifelines.addTimeUsed || fiftyFiftyLoading || isAnswered || !currentQuestion) return;
    playClick();
    activateAddTime();
    addedSecondsRef.current += 15;
    addTime(15);
  };

  // Move to next question or finish
  const handleNext = () => {
    playClick();
    nextQuestion();
  };

  /** Missions, achievements and history, which only the phone keeps. */
  const buildRoundRewards = (
    current: PlayerProgress,
    round: { answers: QuizAnswer[]; questions: Question[]; correctAnswers: number; bestStreak: number },
  ) => {
    const now = new Date();
    return calculateRoundRewards(current, {
      type: run?.type || 'standard',
      id: run?.id || competition?.challengeId || 'quiz-round',
      weekKey: getWeekKey(now),
      today: getLocalDateKey(now),
      previousDay: getPreviousLocalDateKey(now),
      correctAnswers: round.correctAnswers,
      totalQuestions: round.questions.length,
      bestQuestionStreak: round.bestStreak,
      answers: round.answers.map(a => ({ questionId: a.questionId, isCorrect: a.isCorrect })),
      questions: round.questions.map(q => ({ id: q.id, category: q.category })),
    });
  };

  const roundCategory = (roundQuestions: Question[]) => {
    const categories = [...new Set(roundQuestions.map(question => question.category))];
    return categories.length === 1 ? categories[0] : 'mixed';
  };

  /** Sends the answers for grading and shows what the server says. */
  const submitServerRound = async () => {
    const sessionId = activeSessionIdRef.current;
    if (!sessionId) return;
    const attempt = roundAttemptRef.current;
    setSubmittingScore(true);
    setScoreSubmissionError(null);
    setCanRetrySubmit(false);
    try {
      const sessionAnswers: SessionAnswer[] = answers.map(a => ({
        itemId: a.questionId,
        timeMs: Math.max(0, Math.round(a.responseTimeMs)),
        ...(a.selectedOptionIndex >= 0 ? { choiceIndex: a.selectedOptionIndex } : {}),
      }));
      const result = await submitSession(sessionId, sessionAnswers);
      if (attempt !== roundAttemptRef.current) return;
      activeSessionIdRef.current = null;
      applyServerResult(result);
      const graded = useQuizStore.getState();

      // The Profile page reviews misses from the question pack on the phone, which has its own ids.
      const packIdByText = new Map(DEFAULT_TRIVIA_QUESTIONS.map(question => [question.question_text, question.id]));
      const missedPackIds = graded.answers.filter(answer => !answer.isCorrect).flatMap(answer => {
        const text = graded.questions.find(question => question.id === answer.questionId)?.question_text;
        const packId = text === undefined ? undefined : packIdByText.get(text);
        return packId ? [packId] : [];
      });

      setProgress(current => {
        const rewards = buildRoundRewards(current, {
          answers: graded.answers,
          questions: graded.questions,
          correctAnswers: result.correctAnswers,
          bestStreak: result.bestStreak,
        });
        const recorded = recordGameResult(rewards.progress, {
          gameId: 'trivia-sprint',
          title: 'Trivia Sprint',
          category: roundCategory(graded.questions),
          score: result.score,
          correctAnswers: result.correctAnswers,
          totalQuestions: result.totalItems,
          xpEarned: result.progress.xpEarned,
          missedQuestionIds: missedPackIds,
          challengeId: competition?.challengeId,
        });
        return {
          ...recorded,
          xp: Math.max(recorded.xp, result.progress.xp),
          currentDailyStreak: result.progress.currentStreak,
          bestDailyStreak: Math.max(recorded.bestDailyStreak, result.progress.longestStreak),
        };
      });
      setEarnedXp(result.progress.xpEarned);
      setLeveledUp(result.progress.leveledUp);
      setNewLevel(result.progress.level);
      setSavedMessage(result.leaderboard.eligible
        ? 'Score saved to leaderboard!'
        : result.leaderboard.reason === 'guest'
          ? 'Progress saved. Sign in to appear on the leaderboard.'
          : 'Progress saved.');
      setScoreSubmitted(true);
      setServerResultReady(true);
      playFinished();
    } catch (error) {
      if (attempt !== roundAttemptRef.current) return;
      console.warn('Failed to submit quiz session:', error);
      const alreadySaved = error instanceof ApiError && error.code === 'ALREADY_SUBMITTED';
      setScoreSubmissionError(alreadySaved
        ? 'Your round was saved, but its results didn’t reach this device.'
        : error instanceof Error ? error.message : 'Your answers could not be sent.');
      // Only worth repeating when the request may simply not have got through.
      setCanRetrySubmit(!(error instanceof ApiError) || error.status === 0 || error.status >= 500);
    } finally {
      if (attempt === roundAttemptRef.current) setSubmittingScore(false);
    }
  };

  // When the round finishes: send it for grading, or work out the rewards on the phone
  useEffect(() => {
    if (status !== 'finished' || resultsProcessed.current) return;
    resultsProcessed.current = true;
    if (isServerRound) {
      void submitServerRound();
      return;
    }
    playFinished();

    const roundRewards = buildRoundRewards(progress, {
      answers,
      questions,
      correctAnswers: correctAnswersCount,
      bestStreak,
    });
    const previousLevel = Math.floor(progress.xp / XP_PER_LEVEL) + 1;
    const updatedLevel = Math.floor(roundRewards.progress.xp / XP_PER_LEVEL) + 1;
    setLeveledUp(updatedLevel > previousLevel);
    setNewLevel(updatedLevel);
    setEarnedXp(roundRewards.xpEarned);
    setProgress(recordGameResult(roundRewards.progress, {
      gameId: 'trivia-sprint',
      title: 'Trivia Sprint',
      category: roundCategory(questions),
      score,
      correctAnswers: correctAnswersCount,
      totalQuestions,
      xpEarned: roundRewards.xpEarned,
      challengeId: competition?.challengeId,
      missedQuestionIds,
    }));
    setScoreSubmissionError('Saved on this device only.');
  }, [status]);

  const handlePracticeMissedQuestions = () => {
    if (missedQuestions.length === 0) return;
    resultsProcessed.current = false;
    activeSessionIdRef.current = null;
    setScoreSubmitted(false);
    setScoreSubmissionError(null);
    setMissedReviewExpanded(false);
    setHasStartedRound(true);
    playClick();
    startQuiz(missedQuestions);
  };

  // Restart quiz
  const handlePlayAgain = () => {
    resultsProcessed.current = false;
    activeSessionIdRef.current = null;
    setScoreSubmitted(false);
    setScoreSubmissionError(null);
    setMissedReviewExpanded(false);
    setLeveledUp(false);
    setNewLevel(undefined);
    setPaused(false);
    playClick();

    const shuffled = [...DEFAULT_TRIVIA_QUESTIONS].sort(() => 0.5 - Math.random()).slice(0, 10);
    startQuiz(shuffled, SERVER_TRIVIA_RUN);
    void startServerRound();
  };

  // Pause & Exit with styled in-game modal
  const handlePauseQuiz = () => {
    if (status !== 'playing') return;
    void playClick();
    stopTimer();
    setPaused(true);
  };

  const handleResumeQuiz = () => {
    void playClick();
    setPaused(false);
    if (!isAnswered && !fiftyFiftyLoading && hasStartedRound) {
      startTimer();
    }
  };

  const handleExitQuiz = () => {
    void playClick();
    if (status === 'playing' && hasStartedRound) {
      stopTimer();
      setExitConfirmVisible(true);
    } else {
      resetQuiz();
      router.replace('/(tabs)');
    }
  };

  const confirmExitQuiz = () => {
    setExitConfirmVisible(false);
    setPaused(false);
    stopTimer();
    resetQuiz();
    router.replace('/(tabs)');
  };

  const openFriendChallenge = () => {
    resetQuiz();
    if (!user || user.isAnonymous) {
      router.replace({ pathname: '/(tabs)/profile', params: { account: '1' } });
      return;
    }
    router.replace({ pathname: '/(tabs)/compete', params: { tab: 'challenge' } });
  };

  const handleShareScore = async () => {
    playClick();
    setShareError(null);
    const grid = answers.map(a => (a.isCorrect ? '🟩' : '🟥')).join('');
    try {
      await Share.share({
        message: competition
          ? `THE UNPACKING: Play Along\n${grid}\nScore: ${score.toLocaleString()} · Streak: ${bestStreak}\nChallenge code: ${competition.shareCode}`
          : `THE UNPACKING: Play Along\n${grid}\nScore: ${score.toLocaleString()} · Streak: ${bestStreak}\nThink you can beat it?`,
      });
    } catch (error) {
      setShareError(error instanceof Error ? error.message : 'Could not share your score.');
    }
  };

  // Fallback if no questions are loaded
  if (!currentQuestion && status === 'playing') {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading trivia challenge...</Text>
      </SafeAreaView>
    );
  }

  // ═════════════════════════════════════════════════════════════════════════
  // RESULTS / GAME OVER SCREEN
  // ═════════════════════════════════════════════════════════════════════════
  if (status === 'finished' && isServerRound && !serverResultReady) {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.centerContainer}>
        {scoreSubmissionError ? (
          <>
            <Text style={styles.emptyRoundTitle}>No results to show</Text>
            <Text accessibilityRole="alert" style={styles.emptyRoundMessage}>{scoreSubmissionError}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.returnToGamesButton}
              onPress={canRetrySubmit ? () => void submitServerRound() : handlePlayAgain}
            >
              <Text style={styles.returnToGamesText}>{canRetrySubmit ? 'Send Again' : 'Play Again'}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={styles.homeBtn} onPress={confirmExitQuiz}>
              <Home size={18} color={COLORS.gray} />
              <Text style={styles.homeBtnText}>Back to Home</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Marking your answers…</Text>
          </>
        )}
      </SafeAreaView>
    );
  }

  if (status === 'finished') {
    const accuracy = totalQuestions > 0 ? Math.round((correctAnswersCount / totalQuestions) * 100) : 0;
    const isWin = accuracy >= 70;

    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
        <ConfettiOverlay active={isWin} />
        <ScrollView contentContainerStyle={[styles.resultsContent, isCompact && styles.resultsContentCompact]} showsVerticalScrollIndicator={false}>
          <ResultsCelebration
            title={accuracy === 100 ? 'Perfection!' : isWin ? 'Awesome Job!' : 'Good Effort!'}
            message={
              isWin
                ? 'You conquered this trivia round with flying colors.'
                : 'Keep practicing to master all categories!'
            }
            score={score}
            xp={earnedXp}
            accuracy={accuracy}
            leveledUp={leveledUp}
            newLevel={newLevel}
          />

          {/* Stats Breakdown */}
          <View style={styles.resultsStatsGrid}>
            <View style={styles.resultsStatBox}>
              <Text style={styles.resultsStatVal}>
                {correctAnswersCount} / {totalQuestions}
              </Text>
              <Text style={styles.resultsStatLbl}>Correct</Text>
            </View>

            <View style={styles.resultsStatBox}>
              <Text style={styles.resultsStatVal}>{accuracy}%</Text>
              <Text style={styles.resultsStatLbl}>Accuracy</Text>
            </View>

            <View style={styles.resultsStatBox}>
              <Text style={styles.resultsStatVal}>🔥 {bestStreak}</Text>
              <Text style={styles.resultsStatLbl}>Best Streak</Text>
            </View>
          </View>

          {answers.length > 0 && (
            <View style={styles.missedReviewSection}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ expanded: missedReviewExpanded }}
                style={styles.missedReviewToggle}
                onPress={() => setMissedReviewExpanded(expanded => !expanded)}
              >
                <Text style={styles.missedReviewTitle}>
                  Review all questions ({correctAnswersCount} right, {totalQuestions - correctAnswersCount} missed)
                </Text>
                <ChevronRight
                  size={18}
                  color={COLORS.primaryDark}
                  style={missedReviewExpanded ? styles.missedReviewIconExpanded : undefined}
                />
              </TouchableOpacity>
              {missedReviewExpanded && (
                <View style={styles.missedReviewBody}>
                  <View style={styles.missedQuestionList}>
                    {questions.map((question, index) => {
                      const answer = answers.find(item => item.questionId === question.id);
                      const gotIt = Boolean(answer?.isCorrect);
                      const selectedAnswer = answer && answer.selectedOptionIndex >= 0
                        ? question.options[answer.selectedOptionIndex]
                        : null;
                      return (
                        <View key={question.id} style={styles.missedQuestionCard}>
                          <View style={styles.reviewHeadingRow}>
                            <Text style={styles.missedQuestionNumber}>QUESTION {index + 1}</Text>
                            <View style={styles.reviewMark}>
                              {gotIt ? <CheckCircle2 size={14} color="#34A853" /> : <XCircle size={14} color="#EA4335" />}
                              <Text style={[styles.reviewMarkText, gotIt ? styles.reviewMarkRight : styles.reviewMarkMissed]}>
                                {gotIt ? 'Got it' : 'Missed'}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.missedQuestionText}>{question.question_text}</Text>
                          <Text style={[styles.missedSelectedAnswer, gotIt && styles.reviewAnswerRight]}>
                            Your answer: {selectedAnswer ?? 'No answer'}
                          </Text>
                          {!gotIt && (
                            <Text style={styles.missedCorrectAnswer}>
                              Correct answer: {question.options[question.correct_option_index ?? -1]}
                            </Text>
                          )}
                          {question.explanation ? (
                            <Text style={styles.missedExplanation}>{question.explanation}</Text>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                  {missedQuestions.length > 0 && (
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={styles.practiceMissedButton}
                      onPress={handlePracticeMissedQuestions}
                    >
                      <RotateCcw size={16} color={COLORS.white} />
                      <Text style={styles.practiceMissedText}>
                        Practice missed questions
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Cloud Sync Status */}
          <View style={styles.cloudScoreStatus}>
            {submittingScore ? (
              <View style={styles.cloudRow}>
                <ActivityIndicator size="small" color={COLORS.blue} />
                <Text style={styles.cloudStatusText}>Saving score to leaderboard...</Text>
              </View>
            ) : scoreSubmitted ? (
              <View style={styles.cloudRow}>
                <CheckCircle2 size={16} color="#34A853" />
                <Text style={[styles.cloudStatusText, { color: '#34A853' }]}>
                  {savedMessage}
                </Text>
              </View>
            ) : scoreSubmissionError ? (
              <Text accessibilityRole="alert" style={styles.cloudStatusText}>{scoreSubmissionError}</Text>
            ) : null}
          </View>
          {competition && (
            <ChallengeResultsPanel
              challengeId={competition.challengeId}
              userId={user?.uid ?? ''}
              submissionMessage={submittingScore
                ? 'Saving your challenge result…'
                : scoreSubmitted
                  ? 'Your result is saved to this friend challenge.'
                  : scoreSubmissionError}
              submissionError={Boolean(scoreSubmissionError)}
            />
          )}

          {/* Actions */}
          <View style={styles.resultsActionGroup}>
            <GameButton
              label="Play Again"
              variant="primary"
              haptic={false}
              accessibilityLabel="Play another round"
              leftIcon={<RotateCcw size={18} color={COLORS.white} />}
              onPress={handlePlayAgain}
            />

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityHint={user && !user.isAnonymous ? 'Opens friend challenge setup' : 'Opens account creation'}
              style={styles.secondaryActionBtn}
              onPress={openFriendChallenge}
              activeOpacity={0.85}
            >
              <Swords size={18} color={COLORS.primaryDark} />
              <Text style={styles.secondaryActionBtnText}>
                {user && !user.isAnonymous ? 'Challenge a Friend' : 'Create an Account to Challenge Friends'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity accessibilityRole="button" style={styles.shareBtn} onPress={handleShareScore} activeOpacity={0.85}>
              <Share2 size={18} color={COLORS.blue} />
              <Text style={styles.shareBtnText}>Share Your Score</Text>
            </TouchableOpacity>
            {shareError && <Text accessibilityRole="alert" style={styles.shareErrorText}>{shareError}</Text>}

            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Return to Home" style={styles.homeBtn} onPress={handleExitQuiz} activeOpacity={0.85}>
              <Home size={18} color={COLORS.gray} />
              <Text style={styles.homeBtnText}>Back to Home</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!currentQuestion) {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.centerContainer}>
        <Text style={styles.emptyRoundTitle}>No active trivia round</Text>
        <Text style={styles.emptyRoundMessage}>Choose a game from the library to start playing.</Text>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.returnToGamesButton}
          onPress={() => {
            playClick();
            resetQuiz();
            router.replace('/(tabs)/games');
          }}
        >
          <Text style={styles.returnToGamesText}>Back to Games</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ═════════════════════════════════════════════════════════════════════════
  // PLAYING / ACTIVE QUIZ SCREEN
  // ═════════════════════════════════════════════════════════════════════════
  const diffInfo = DIFFICULTY_CONFIG[currentQuestion.difficulty] || DIFFICULTY_CONFIG.easy;
  const progressRatio = totalQuestions > 0 ? (currentQuestionIndex + 1) / totalQuestions : 0;
  const isTimeUrgent = timeLeft <= 5;

  // Waiting for the server's questions, or it couldn't be reached
  if (startingRound || startError) {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.centerContainer}>
        {startingRound ? (
          <>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Starting your round…</Text>
            <Text style={styles.emptyRoundMessage}>The first round of the day can take up to a minute.</Text>
          </>
        ) : (
          <>
            <Text style={styles.emptyRoundTitle}>Couldn’t start the round</Text>
            <Text accessibilityRole="alert" style={styles.emptyRoundMessage}>{startError}</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.returnToGamesButton} onPress={() => void startServerRound()}>
              <Text style={styles.returnToGamesText}>Try Again</Text>
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity accessibilityRole="button" style={styles.homeBtn} onPress={confirmExitQuiz}>
          <Home size={18} color={COLORS.gray} />
          <Text style={styles.homeBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // Pre-game Briefing Card (no clock surprise!)
  if (status === 'playing' && !hasStartedRound && currentQuestion) {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.briefingScroll} showsVerticalScrollIndicator={false}>
          <GameBriefingCard
            gameId="trivia-sprint"
            title={competition ? 'Friend Challenge' : 'Trivia Sprint'}
            subtitle={isServerRound
              ? 'Beat the clock, build your streak multiplier, and use your 50:50 or +15s lifelines wisely. Your answers are marked at the end.'
              : 'Beat the clock, build your streak multiplier, and use your 50:50 or +15s lifelines wisely.'}
            questionCount={totalQuestions}
            secondsPerQuestion={questionTimeLimit}
            personalBest={progress.personalBests['trivia-sprint']}
            onStart={() => {
              if (isServerRound) {
                void startServerRound();
                return;
              }
              setHasStartedRound(true);
              resetTimer(questionTimeLimit);
              startTimer();
            }}
            onCancel={() => {
              resetQuiz();
              router.replace('/(tabs)/games');
            }}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
      {/* Top Bar */}
      <View style={[styles.topBar, isCompact && styles.topBarCompact]}>
        <TouchableOpacity accessibilityRole="button" style={styles.exitBtn} onPress={handleExitQuiz} accessibilityLabel="Exit Quiz">
          <X size={20} color={COLORS.dark} />
        </TouchableOpacity>

        {/* Progress Bar & Counter */}
        <View style={styles.topCenter}>
          <Text style={styles.questionCounter}>
            Question {currentQuestionIndex + 1} of {totalQuestions}
          </Text>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Quiz progress"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(progressRatio * 100) }}
            style={styles.headerProgressBarBg}
          >
            <View style={[styles.headerProgressBarFill, { width: `${progressRatio * 100}%` }]} />
          </View>
        </View>

        {/* Pause & Live Score */}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Pause round"
          style={styles.pauseBtn}
          onPress={handlePauseQuiz}
        >
          <Pause size={16} color={COLORS.dark} />
        </TouchableOpacity>
        {!isServerRound && (
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreText}>{score}</Text>
            <Text style={styles.scoreLabel}>PTS</Text>
          </View>
        )}
      </View>

      <ScrollView
        contentContainerStyle={[styles.quizScrollContent, isCompact && styles.quizScrollContentCompact]}
        showsVerticalScrollIndicator={false}
      >
        {/* Streak & Live Timer Bar */}
        <View style={styles.timerRow}>
          {!isServerRound && (
            <View style={styles.streakPill}>
              <Flame size={16} color={currentStreak >= 3 ? COLORS.red : COLORS.orange} fill={currentStreak >= 3 ? COLORS.redLight : COLORS.orangeLight} />
              <Text style={styles.streakPillText}>
                {currentStreak}{currentStreak >= 5 ? ' · 1.5×' : currentStreak >= 3 ? ' · 1.2×' : ' streak'}
              </Text>
            </View>
          )}
          <View style={styles.timerBarWrap}>
            <TimerBar timeLeft={timeLeft} totalTime={questionTimeLimit} />
          </View>
        </View>

        {/* Lifelines Bar */}
        <View style={styles.lifelinesRow}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={lifelines.fiftyFiftyUsed ? 'Fifty-fifty lifeline already used' : 'Use fifty-fifty lifeline'}
            accessibilityState={{ disabled: lifelines.fiftyFiftyUsed || fiftyFiftyLoading || isAnswered, busy: fiftyFiftyLoading }}
            style={[
              styles.lifelineBtn,
              lifelines.fiftyFiftyUsed && styles.lifelineBtnUsed,
            ]}
            onPress={handleFiftyFifty}
            disabled={lifelines.fiftyFiftyUsed || fiftyFiftyLoading || isAnswered}
          >
            <Text style={styles.lifelineIcon}>✂️</Text>
            <Text style={styles.lifelineLabel}>
              {fiftyFiftyLoading ? '50:50…' : lifelines.fiftyFiftyUsed ? '50:50 Used' : '50:50'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={lifelines.addTimeUsed ? 'Extra time lifeline already used' : 'Add 15 seconds to the timer'}
            accessibilityState={{ disabled: lifelines.addTimeUsed || isAnswered }}
            style={[
              styles.lifelineBtn,
              lifelines.addTimeUsed && styles.lifelineBtnUsed,
            ]}
            onPress={handleAddTime}
            disabled={lifelines.addTimeUsed || isAnswered}
          >
            <Text style={styles.lifelineIcon}>⏳</Text>
            <Text style={styles.lifelineLabel}>
              {lifelines.addTimeUsed ? '+15s Used' : '+15s Time'}
            </Text>
          </TouchableOpacity>
        </View>

        {lifelineError && (
          <Text accessibilityRole="alert" style={styles.cloudStatusText}>{lifelineError}</Text>
        )}

        <ShakeView trigger={shakeTrigger}>
        <QuestionSlide slideKey={currentQuestionIndex} style={styles.questionSlideWrap}>
        {/* Question Card */}
        <View style={styles.questionCard}>
          <ScorePopup
            points={isAnswered && selectedOption === currentQuestion.correct_option_index ? earnedPointsDisplay : null}
            triggerKey={`${currentQuestionIndex}-${isAnswered}`}
          />
          <View style={styles.metaRow}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>
                {getQuestionCategoryLabel(currentQuestion.category)}
              </Text>
            </View>

            <View style={[styles.diffPill, { backgroundColor: diffInfo.bg }]}>
              <Text style={[styles.diffPillText, { color: diffInfo.color }]}>
                {diffInfo.label}
              </Text>
            </View>
          </View>

          <Text style={[styles.questionText, isCompact && styles.questionTextCompact]}>{currentQuestion.question_text}</Text>

          {/* Code snippet if present */}
          {currentQuestion.code_snippet && (
            <View style={styles.codeSnippetBox}>
              <Text style={styles.codeSnippetText}>{currentQuestion.code_snippet}</Text>
            </View>
          )}
        </View>

        {/* Options List */}
        <View style={styles.optionsList}>
          {currentQuestion.options.map((option, index) => {
            const isEliminated = eliminatedOptions.includes(index);
            const isCorrect = index === currentQuestion.correct_option_index;
            const isSelected = selectedOption === index;
            const isLockedIn = isServerRound && isAnswered && isSelected;
            const isWrong = !isServerRound && isAnswered && isSelected && !isCorrect;
            const isDimmed = isAnswered && !isCorrect && !isSelected;

            return (
              <TouchableOpacity
                key={index}
                accessibilityRole="button"
                accessibilityLabel={`Option ${OPTION_LABELS[index]}: ${option}${isAnswered && isCorrect ? ', correct answer' : isWrong ? ', incorrect answer' : ''}`}
                accessibilityState={{ selected: isSelected, disabled: isAnswered || isEliminated }}
                style={[
                  styles.optionCard,
                  isAnswered && isCorrect && styles.optionCorrect,
                  isWrong && styles.optionWrong,
                  isLockedIn && styles.optionLockedIn,
                  isDimmed && styles.optionDimmed,
                  isEliminated && styles.optionEliminated,
                ]}
                onPress={() => handleSelectOption(index)}
                disabled={isAnswered || isEliminated}
                activeOpacity={0.75}
              >
                <View
                  style={[
                    styles.optionLabelBox,
                    isAnswered && isCorrect
                      ? styles.optionLabelBoxCorrect
                      : isWrong
                      ? styles.optionLabelBoxWrong
                      : styles.optionLabelBoxDefault,
                  ]}
                >
                  <Text
                    style={[
                      styles.optionLabelLetter,
                      !isAnswered || (!isCorrect && !isWrong)
                        ? styles.optionLabelLetterDefault
                        : styles.optionLabelLetterReveal,
                    ]}
                  >
                    {OPTION_LABELS[index]}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.optionText,
                    isEliminated && styles.optionTextEliminated,
                    isAnswered && isCorrect && styles.optionTextCorrect,
                    isWrong && styles.optionTextWrong,
                  ]}
                >
                  {option}
                </Text>

                {isAnswered && isCorrect && <CheckCircle2 size={20} color="#34A853" />}
                {isWrong && <XCircle size={20} color="#EA4335" />}
              </TouchableOpacity>
            );
          })}
        </View>
        </QuestionSlide>
        </ShakeView>

        {/* Explanation & Next Button Banner */}
        {isAnswered && isServerRound && (
          <View style={styles.explanationCard}>
            <View style={styles.explanationHeader}>
              <Text style={styles.explanationTitle}>
                {selectedOption === -1 ? '⏰ Time’s up' : '🔒 Answer locked in'}
              </Text>
            </View>
            <GameButton
              label={currentQuestionIndex + 1 >= totalQuestions ? 'View Results' : 'Next Question'}
              variant="primary"
              compact
              haptic={false}
              rightIcon={<ChevronRight size={18} color={COLORS.white} />}
              onPress={handleNext}
            />
          </View>
        )}
        {isAnswered && !isServerRound && (
          <View
            style={[
              styles.explanationCard,
              selectedOption === currentQuestion.correct_option_index
                ? styles.explanationCardCorrect
                : styles.explanationCardIncorrect,
            ]}
          >
            <View style={styles.explanationHeader}>
              <Text
                style={[
                  styles.explanationTitle,
                  selectedOption === currentQuestion.correct_option_index
                    ? styles.explanationTitleCorrect
                    : styles.explanationTitleIncorrect,
                ]}
              >
                {selectedOption === currentQuestion.correct_option_index
                  ? '🎉 Correct!'
                  : selectedOption === -1
                  ? "⏰ Time's Up!"
                  : '❌ Incorrect'}
              </Text>
              {earnedPointsDisplay !== null && earnedPointsDisplay > 0 && (
                <View style={styles.pointsEarnedBadge}>
                  <Text style={styles.pointsEarnedText}>+{earnedPointsDisplay} pts</Text>
                </View>
              )}
            </View>

            {currentQuestion.explanation ? (
              <Text style={styles.explanationBody}>{currentQuestion.explanation}</Text>
            ) : null}

            <GameButton
              label={currentQuestionIndex + 1 >= totalQuestions ? 'View Results' : 'Next Question'}
              variant="primary"
              compact
              haptic={false}
              rightIcon={<ChevronRight size={18} color={COLORS.white} />}
              onPress={handleNext}
            />
          </View>
        )}
      </ScrollView>

      <ConfirmModal
        visible={paused}
        title="Round paused"
        message="Catch your breath. Your timer is stopped until you resume."
        confirmLabel="Resume"
        cancelLabel="Exit Round"
        tone="neutral"
        icon="pause"
        onConfirm={handleResumeQuiz}
        onCancel={confirmExitQuiz}
      />

      <ConfirmModal
        visible={exitConfirmVisible}
        title="Exit this round?"
        message="Your current progress and score for this round will be lost."
        confirmLabel="Exit"
        cancelLabel="Keep Playing"
        tone="danger"
        onConfirm={confirmExitQuiz}
        onCancel={() => {
          setExitConfirmVisible(false);
          if (!isAnswered && !paused && !fiftyFiftyLoading && hasStartedRound) startTimer();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.gray,
  },
  emptyRoundTitle: { color: COLORS.dark, fontSize: 20, fontWeight: '900' },
  emptyRoundMessage: { maxWidth: 280, color: COLORS.gray, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  returnToGamesButton: { minHeight: 46, justifyContent: 'center', paddingHorizontal: SPACING.lg, backgroundColor: COLORS.primary, borderRadius: 14 },
  returnToGamesText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  topBar: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  briefingScroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 24,
    justifyContent: 'center',
  },
  pauseBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    marginRight: 6,
  },
  topBarCompact: {
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  exitBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: COLORS.background,
  },
  topCenter: {
    flex: 1,
    marginHorizontal: SPACING.md,
    alignItems: 'center',
  },
  questionCounter: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.dark,
    marginBottom: 4,
  },
  headerProgressBarBg: {
    width: '100%',
    height: 7,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  headerProgressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 3,
  },
  scoreBadge: {
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    minWidth: 48,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
  },
  scoreText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
    ...TABULAR_NUMS,
  },
  scoreLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  quizScrollContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  quizScrollContentCompact: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: SPACING.md,
  },
  timerBarWrap: {
    flex: 1,
  },
  questionSlideWrap: {
    position: 'relative',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF4E5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FCD8BA',
  },
  streakPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FA7B17',
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  timerBadgeUrgent: {
    backgroundColor: '#FEECEB',
    borderColor: '#FECACA',
  },
  timerText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.blue,
  },
  timerTextUrgent: {
    color: '#EA4335',
  },
  lifelinesRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  lifelineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    minHeight: 42,
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  lifelineBtnUsed: {
    opacity: 0.45,
    backgroundColor: '#F1F5F9',
  },
  lifelineIcon: {
    fontSize: 14,
  },
  lifelineLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.dark,
  },
  questionCard: {
    backgroundColor: COLORS.dark,
    borderRadius: 24,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: '#343A48',
    marginBottom: SPACING.lg,
    ...SHADOWS.md,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  categoryPill: {
    backgroundColor: '#343A48',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  categoryPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#E4E6EB',
    textTransform: 'uppercase',
  },
  diffPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  diffPillText: {
    fontSize: 9,
    fontWeight: '800',
  },
  questionText: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.white,
    lineHeight: 31,
    letterSpacing: -0.2,
  },
  questionTextCompact: {
    fontSize: 19,
    lineHeight: 27,
  },
  codeSnippetBox: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  codeSnippetText: {
    color: '#38BDF8',
    fontFamily: 'monospace',
    fontSize: 12,
  },
  optionsList: {
    gap: 11,
    marginBottom: SPACING.md,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: 16,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    borderColor: COLORS.border,
    borderBottomColor: COLORS.borderDark,
    minHeight: 64,
    ...SHADOWS.sm,
  },
  optionLabelBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  optionLabelBoxDefault: {
    backgroundColor: COLORS.blueLight,
  },
  optionLabelBoxCorrect: {
    backgroundColor: COLORS.green,
  },
  optionLabelBoxWrong: {
    backgroundColor: COLORS.red,
  },
  optionLabelLetter: {
    fontWeight: '700',
    fontSize: 13,
  },
  optionLabelLetterDefault: {
    color: COLORS.blueDark,
  },
  optionLabelLetterReveal: {
    color: COLORS.white,
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.dark,
  },
  optionCorrect: {
    borderColor: '#34A853',
    backgroundColor: '#E6F4EA',
  },
  optionTextCorrect: {
    color: '#1E6A36',
    fontWeight: '800',
  },
  optionWrong: {
    borderColor: '#EA4335',
    backgroundColor: '#FEECEB',
  },
  optionTextWrong: {
    color: '#A82B20',
    fontWeight: '800',
  },
  optionLockedIn: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  optionDimmed: {
    opacity: 0.45,
  },
  optionEliminated: {
    opacity: 0.25,
    borderStyle: 'dashed',
  },
  optionTextEliminated: {
    textDecorationLine: 'line-through',
  },
  explanationCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 4,
    ...SHADOWS.sm,
  },
  explanationCardCorrect: { backgroundColor: '#F3FBF5', borderColor: '#B7E2C2' },
  explanationCardIncorrect: { backgroundColor: '#FFF7F6', borderColor: '#F2C6C2' },
  explanationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  explanationTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.dark,
  },
  explanationTitleCorrect: { color: '#1E6A36' },
  explanationTitleIncorrect: { color: '#A82B20' },
  pointsEarnedBadge: {
    backgroundColor: '#E6F4EA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pointsEarnedText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#34A853',
  },
  explanationBody: {
    fontSize: 13,
    color: COLORS.gray,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 14,
    ...SHADOWS.sm,
  },
  nextBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.white,
  },

  // Results Styles
  resultsContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: 28,
    paddingBottom: SPACING.xxl,
    alignItems: 'center',
  },
  resultsContentCompact: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
  },
  celebrationBox: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
    maxWidth: 520,
  },
  trophyCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
    ...SHADOWS.md,
  },
  trophyEmoji: {
    fontSize: 40,
  },
  resultsTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.dark,
    letterSpacing: -0.3,
  },
  resultsSub: {
    fontSize: 13,
    color: COLORS.gray,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: SPACING.md,
  },
  scoreCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F0D8DA',
    marginBottom: SPACING.md,
    ...SHADOWS.sm,
  },
  scoreCardLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.gray,
    letterSpacing: 1.2,
  },
  scoreCardValue: {
    fontSize: 42,
    fontWeight: '700',
    color: COLORS.dark,
    marginVertical: 4,
    letterSpacing: -1,
    ...TABULAR_NUMS,
  },
  xpEarnedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.goldLight,
    borderWidth: 1,
    borderColor: '#F3DC9A',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  xpEarnedText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.goldDark,
  },
  resultsStatsGrid: {
    flexDirection: 'row',
    width: '100%',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  resultsStatBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: SPACING.md,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  resultsStatVal: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.dark,
  },
  resultsStatLbl: {
    fontSize: 11,
    color: COLORS.gray,
    fontWeight: '600',
    marginTop: 2,
  },
  missedReviewSection: {
    width: '100%',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
  },
  missedReviewToggle: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  missedReviewTitle: { flex: 1, color: COLORS.dark, fontSize: 13, fontWeight: '900' },
  missedReviewIconExpanded: { transform: [{ rotate: '90deg' }] },
  missedReviewBody: { gap: SPACING.sm },
  missedQuestionList: { gap: SPACING.sm },
  missedQuestionCard: { gap: 6, padding: SPACING.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14 },
  reviewHeadingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewMark: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  reviewMarkText: { fontSize: 11, fontWeight: '900' },
  reviewMarkRight: { color: '#1E6A36' },
  reviewMarkMissed: { color: '#A82B20' },
  reviewAnswerRight: { color: '#1E6A36' },
  missedQuestionNumber: { color: COLORS.gray, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  missedQuestionText: { color: COLORS.dark, fontSize: 13, lineHeight: 19, fontWeight: '800' },
  missedSelectedAnswer: { color: COLORS.redDark, fontSize: 11, lineHeight: 16 },
  missedCorrectAnswer: { color: COLORS.greenDark, fontSize: 11, lineHeight: 16, fontWeight: '800' },
  missedExplanation: { color: COLORS.gray, fontSize: 11, lineHeight: 16 },
  practiceMissedButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
  },
  practiceMissedText: { color: COLORS.white, fontSize: 12, fontWeight: '900' },
  cloudScoreStatus: {
    marginBottom: SPACING.lg,
    minHeight: 24,
    justifyContent: 'center',
  },
  cloudRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cloudStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.gray,
  },
  resultsActionGroup: {
    width: '100%',
    gap: SPACING.sm,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 16,
    ...SHADOWS.sm,
  },
  primaryActionBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryActionBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.dark,
    textAlign: 'center',
    flexShrink: 1,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EFF6FF',
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.blue,
  },
  shareErrorText: {
    color: COLORS.redDark,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  homeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  homeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.gray,
  },
});
