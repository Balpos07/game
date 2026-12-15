import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  Share,
} from 'react-native';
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
} from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { useQuizStore } from '@/store/useQuizStore';
import { useTimer } from '@/hooks/useTimer';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import { useQuestionBank } from '@/hooks/useQuestionBank';
import { getQuestionCategoryLabel } from '@/types/quiz';
import { submitScoreToFirebase } from '@/lib/gameServices';
import {
  calculateRoundRewards,
  getLocalDateKey,
  getPreviousLocalDateKey,
  getWeekKey,
  recordGameResult,
  type PlayerProgress,
} from '@/lib/playerProgress';
import ConfettiOverlay from '@/components/ConfettiOverlay';
import { ChallengeResultsPanel } from '@/components/games/GameFrame';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const DIFFICULTY_CONFIG = {
  easy: { color: '#34A853', bg: '#E6F4EA', label: 'EASY' },
  medium: { color: '#FA7B17', bg: '#FFF3E0', label: 'MEDIUM' },
  hard: { color: '#EA4335', bg: '#FEECEB', label: 'HARD' },
};

export default function QuizScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { progress, setProgress } = usePlayerProgress(user?.uid ?? null, authLoading);
  const { questions: questionBank } = useQuestionBank();
  const { playClick, playCorrect, playWrong, playStreak, playFinished } = useSoundEffects();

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
    resetQuiz,
  } = useQuizStore();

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

  // Rewards state
  const [earnedXp, setEarnedXp] = useState<number>(0);
  const resultsProcessed = useRef(false);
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
    playWrong();
    submitAnswer(currentQuestion.id, -1, 0, questionTimeLimit);
  };

  const { timeLeft, isRunning, startTimer, stopTimer, resetTimer, addTime } = useTimer(
    questionTimeLimit,
    handleTimeExpire
  );

  // Initialize timer on question change
  useEffect(() => {
    if (status === 'playing' && currentQuestion) {
      setIsAnswered(false);
      setSelectedOption(null);
      setEliminatedOptions([]);
      setEarnedPointsDisplay(null);
      resetTimer(currentQuestion.time_limit_seconds || 15);
      startTimer();
    }
  }, [currentQuestionIndex, status]);

  // Handle Answer Selection
  const handleSelectOption = (index: number) => {
    if (isAnswered || !currentQuestion) return;
    stopTimer();
    setIsAnswered(true);
    setSelectedOption(index);

    const isCorrect = index === currentQuestion.correct_option_index;
    if (isCorrect) {
      if (currentStreak + 1 >= 3) {
        playStreak();
      } else {
        playCorrect();
      }
    } else {
      playWrong();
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
  const handleFiftyFifty = () => {
    if (lifelines.fiftyFiftyUsed || isAnswered || !currentQuestion) return;
    playClick();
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
    if (lifelines.addTimeUsed || isAnswered || !currentQuestion) return;
    playClick();
    activateAddTime();
    addTime(15);
  };

  // Move to next question or finish
  const handleNext = () => {
    playClick();
    nextQuestion();
  };

  // When Quiz Finishes: calculate rewards & submit scores
  useEffect(() => {
    if (status === 'finished' && !resultsProcessed.current) {
      resultsProcessed.current = true;
      playFinished();

      const now = new Date();
      const today = getLocalDateKey(now);
      const previousDay = getPreviousLocalDateKey(now);
      const weekKey = getWeekKey(now);

      const roundRewards = calculateRoundRewards(progress, {
        type: run?.type || 'standard',
        id: run?.id || competition?.challengeId || 'quiz-round',
        weekKey,
        today,
        previousDay,
        correctAnswers: correctAnswersCount,
        totalQuestions,
        bestQuestionStreak: bestStreak,
        answers: answers.map(a => ({ questionId: a.questionId, isCorrect: a.isCorrect })),
        questions: questions.map(q => ({ id: q.id, category: q.category })),
      });

      setEarnedXp(roundRewards.xpEarned);
      const categories = [...new Set(questions.map(question => question.category))];
      setProgress(recordGameResult(roundRewards.progress, {
        gameId: 'trivia-sprint',
        title: 'Trivia Sprint',
        category: categories.length === 1 ? categories[0] : 'mixed',
        score,
        correctAnswers: correctAnswersCount,
        totalQuestions,
        xpEarned: roundRewards.xpEarned,
        challengeId: competition?.challengeId,
        missedQuestionIds,
      }));

      // Submit score to Firebase
      const playerUid = user?.uid || 'guest-' + Date.now();
      const playerName = user?.displayName || user?.email?.split('@')[0] || 'Guest Player';

      setSubmittingScore(true);
      submitScoreToFirebase({
        uid: playerUid,
        name: playerName,
        score,
        correctAnswers: correctAnswersCount,
        totalQuestions,
        date: Date.now(),
        challengeId: competition?.challengeId,
        gameId: 'trivia-sprint',
      }).then(result => {
        if (!result.success) throw new Error(result.error ?? 'Score could not be submitted.');
        setScoreSubmitted(true);
        setScoreSubmissionError(null);
      }).catch((err) => {
        console.warn('Failed to submit score to Firebase:', err);
        setScoreSubmissionError(err instanceof Error ? err.message : 'Score could not be submitted.');
      }).finally(() => {
        setSubmittingScore(false);
      });
    }
  }, [status]);

  const handlePracticeMissedQuestions = () => {
    if (missedQuestions.length === 0) return;
    resultsProcessed.current = false;
    setScoreSubmitted(false);
    setScoreSubmissionError(null);
    setMissedReviewExpanded(false);
    playClick();
    startQuiz(missedQuestions);
  };

  // Restart quiz
  const handlePlayAgain = () => {
    resultsProcessed.current = false;
    setScoreSubmitted(false);
    setScoreSubmissionError(null);
    setMissedReviewExpanded(false);
    playClick();

    const shuffled = [...questionBank].sort(() => 0.5 - Math.random()).slice(0, 10);
    startQuiz(shuffled);
  };

  // Exit Quiz with confirmation
  const handleExitQuiz = () => {
    playClick();
    if (status === 'playing') {
      Alert.alert(
        'Exit Quiz?',
        'Your current progress in this round will be lost.',
        [
          { text: 'Keep Playing', style: 'cancel' },
          {
            text: 'Exit',
            style: 'destructive',
            onPress: () => {
              stopTimer();
              resetQuiz();
              router.replace('/(tabs)');
            },
          },
        ]
      );
    } else {
      resetQuiz();
      router.replace('/(tabs)');
    }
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
    try {
      await Share.share({
        message: competition
          ? `I scored ${score.toLocaleString()} points with a streak of ${bestStreak} in my THE UNPACKING: Play Along friend challenge. Use code ${competition.shareCode} to play the same questions.`
          : `I scored ${score.toLocaleString()} points with a streak of ${bestStreak} in THE UNPACKING: Play Along. Can you beat my score?`,
      });
    } catch (error) {
      setShareError(error instanceof Error ? error.message : 'Could not share your score.');
    }
  };

  // Fallback if no questions are loaded
  if (!currentQuestion && status === 'playing') {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading trivia challenge...</Text>
      </SafeAreaView>
    );
  }

  // ═════════════════════════════════════════════════════════════════════════
  // RESULTS / GAME OVER SCREEN
  // ═════════════════════════════════════════════════════════════════════════
  if (status === 'finished') {
    const accuracy = totalQuestions > 0 ? Math.round((correctAnswersCount / totalQuestions) * 100) : 0;
    const isWin = accuracy >= 70;

    return (
      <SafeAreaView style={styles.safeArea}>
        <ConfettiOverlay active={isWin} />
        <ScrollView contentContainerStyle={styles.resultsContent} showsVerticalScrollIndicator={false}>
          {/* Header celebration */}
          <View style={styles.celebrationBox} accessibilityLabel="Round complete">
            <View style={styles.trophyCircle}>
              <Text style={styles.trophyEmoji}>{isWin ? '🏆' : '🎯'}</Text>
            </View>
            <Text accessibilityRole="header" style={styles.resultsTitle}>
              {accuracy === 100 ? 'Perfection!' : isWin ? 'Awesome Job!' : 'Good Effort!'}
            </Text>
            <Text style={styles.resultsSub}>
              {isWin
                ? 'You conquered this trivia round with flying colors.'
                : 'Keep practicing to master all categories!'}
            </Text>
          </View>

          {/* Main Score Card */}
          <View style={styles.scoreCard}>
            <Text style={styles.scoreCardLabel}>FINAL SCORE</Text>
            <Text style={styles.scoreCardValue}>{score.toLocaleString()}</Text>
            <View style={styles.xpEarnedPill}>
              <Award size={14} color={COLORS.primaryDark} />
              <Text style={styles.xpEarnedText}>+{earnedXp} Play Along XP</Text>
            </View>
          </View>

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

          {missedQuestionIds.length > 0 && (
            <View style={styles.missedReviewSection}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ expanded: missedReviewExpanded }}
                style={styles.missedReviewToggle}
                onPress={() => setMissedReviewExpanded(expanded => !expanded)}
              >
                <Text style={styles.missedReviewTitle}>
                  Review missed questions ({missedQuestionIds.length})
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
                    {missedQuestions.map((question, index) => {
                      const answer = answers.find(item => item.questionId === question.id);
                      const selectedAnswer = answer && answer.selectedOptionIndex >= 0
                        ? question.options[answer.selectedOptionIndex]
                        : null;
                      return (
                        <View key={question.id} style={styles.missedQuestionCard}>
                          <Text style={styles.missedQuestionNumber}>QUESTION {index + 1}</Text>
                          <Text style={styles.missedQuestionText}>{question.question_text}</Text>
                          <Text style={styles.missedSelectedAnswer}>
                            Your answer: {selectedAnswer ?? 'No answer'}
                          </Text>
                          <Text style={styles.missedCorrectAnswer}>
                            Correct answer: {question.options[question.correct_option_index]}
                          </Text>
                          {question.explanation ? (
                            <Text style={styles.missedExplanation}>{question.explanation}</Text>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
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
                  Score saved to leaderboard!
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
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Play another round" style={styles.primaryActionBtn} onPress={handlePlayAgain} activeOpacity={0.85}>
              <RotateCcw size={18} color={COLORS.white} />
              <Text style={styles.primaryActionBtnText}>Play Again</Text>
            </TouchableOpacity>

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
      <SafeAreaView style={styles.centerContainer}>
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

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Bar */}
      <View style={styles.topBar}>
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

        {/* Live Score */}
        <View style={styles.scoreBadge}>
          <Text style={styles.scoreText}>{score}</Text>
          <Text style={styles.scoreLabel}>PTS</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.quizScrollContent} showsVerticalScrollIndicator={false}>
        {/* Streak & Timer Row */}
        <View style={styles.statusRow}>
          {/* Streak pill */}
          <View style={styles.streakPill}>
            <Flame size={18} color={currentStreak >= 3 ? '#EA4335' : '#FA7B17'} />
            <Text style={styles.streakPillText}>
              {currentStreak} {currentStreak >= 5 ? '🔥 1.5x' : currentStreak >= 3 ? '⚡ 1.2x' : 'Streak'}
            </Text>
          </View>

          {/* Countdown timer */}
          <View
            accessibilityLabel={`${timeLeft} seconds remaining`}
            accessibilityRole="timer"
            accessibilityValue={{ min: 0, max: questionTimeLimit, now: timeLeft }}
            style={[styles.timerBadge, isTimeUrgent && styles.timerBadgeUrgent]}
          >
            <Clock size={16} color={isTimeUrgent ? '#EA4335' : COLORS.blue} />
            <Text style={[styles.timerText, isTimeUrgent && styles.timerTextUrgent]}>
              {timeLeft}s
            </Text>
          </View>
        </View>

        {/* Lifelines Bar */}
        <View style={styles.lifelinesRow}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={lifelines.fiftyFiftyUsed ? 'Fifty-fifty lifeline already used' : 'Use fifty-fifty lifeline'}
            accessibilityState={{ disabled: lifelines.fiftyFiftyUsed || isAnswered }}
            style={[
              styles.lifelineBtn,
              lifelines.fiftyFiftyUsed && styles.lifelineBtnUsed,
            ]}
            onPress={handleFiftyFifty}
            disabled={lifelines.fiftyFiftyUsed || isAnswered}
          >
            <Text style={styles.lifelineIcon}>✂️</Text>
            <Text style={styles.lifelineLabel}>
              {lifelines.fiftyFiftyUsed ? '50:50 Used' : '50:50'}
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

        {/* Question Card */}
        <View style={styles.questionCard}>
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

          <Text style={styles.questionText}>{currentQuestion.question_text}</Text>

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
            const isWrong = isAnswered && isSelected && !isCorrect;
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
                    {
                      backgroundColor: isAnswered && isCorrect
                        ? '#34A853'
                        : isWrong
                        ? '#EA4335'
                        : COLORS.blueDark,
                    },
                  ]}
                >
                  <Text style={styles.optionLabelLetter}>{OPTION_LABELS[index]}</Text>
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

        {/* Explanation & Next Button Banner */}
        {isAnswered && (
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

            <TouchableOpacity accessibilityRole="button" style={styles.nextBtn} onPress={handleNext} activeOpacity={0.85}>
              <Text style={styles.nextBtnText}>
                {currentQuestionIndex + 1 >= totalQuestions ? 'View Results' : 'Next Question'}
              </Text>
              <ChevronRight size={18} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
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
  exitBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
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
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.primaryDark,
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
    fontWeight: '800',
    color: COLORS.white,
    lineHeight: 32,
    letterSpacing: -0.2,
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
    borderColor: COLORS.border,
    minHeight: 66,
    ...SHADOWS.sm,
  },
  optionLabelBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  optionLabelLetter: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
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
    fontWeight: '900',
    color: COLORS.dark,
    marginVertical: 4,
    letterSpacing: -1,
  },
  xpEarnedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  xpEarnedText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primaryDark,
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
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.dark,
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
