import React, { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, ChevronRight, RotateCcw, Trophy, XCircle } from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING, TABULAR_NUMS } from '@/constants/theme';
import { GameSummary } from '@/components/games/GameFrame';
import { QuestionSlide } from '@/components/ui';
import { useGameProgress } from '@/hooks/useGameProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import {
  calculateRoundRewards,
  getLocalDateKey,
  getPreviousLocalDateKey,
  getWeekKey,
  recordGameResult,
} from '@/lib/playerProgress';
import { BIBLICAL_STATEMENTS, type BiblicalClassification, type BiblicalStatement } from '@/data/is-it-biblical';
import type { SessionAnswer } from '@/lib/api';

const QUESTIONS_PER_ROUND = 5;
const POINTS_PER_CORRECT_ANSWER = 100;
const ANSWER_CHOICES: readonly BiblicalClassification[] = [
  'Biblical',
  'Not biblical',
  'Context matters',
];

type AnswerRecord = { questionId: string; isCorrect: boolean };
type Result = { selected: BiblicalClassification; correct: boolean } | null;

function chooseStatements(itemIds?: string[]) {
  if (itemIds?.length) {
    const statementsById = new Map(BIBLICAL_STATEMENTS.map(item => [item.id, item]));
    return itemIds
      .map(id => statementsById.get(id))
      .filter((item): item is BiblicalStatement => Boolean(item))
      .slice(0, QUESTIONS_PER_ROUND);
  }
  const shuffled = [...BIBLICAL_STATEMENTS];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, Math.min(QUESTIONS_PER_ROUND, shuffled.length));
}

export default function IsItBiblicalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ challengeId?: string | string[]; itemIds?: string | string[] }>();
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  const rawItemIds = Array.isArray(params.itemIds) ? params.itemIds[0] : params.itemIds;
  const challengeItems = rawItemIds ? rawItemIds.split(',').filter(Boolean) : undefined;
  const {
    ready,
    progress,
    setProgress,
    challengeScoreSync,
    beginSession,
    submitBackendSession,
    resetRecordGuard,
  } = useGameProgress({ gameId: 'is-it-biblical', title: 'Is It Biblical?', category: 'bible' });
  const { playClick, playCorrect, playWrong } = useSoundEffects();

  const [statements, setStatements] = useState(() => chooseStatements(challengeItems));
  const [questionIndex, setQuestionIndex] = useState(0);
  const [result, setResult] = useState<Result>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [sessionAnswers, setSessionAnswers] = useState<SessionAnswer[]>([]);
  const [finished, setFinished] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const resultsProcessed = useRef(false);

  useEffect(() => {
    if (ready) void beginSession({ mode: 'ranked', challengeId });
  }, [beginSession, challengeId, ready]);

  const statement = statements[questionIndex];

  const selectAnswer = (choice: BiblicalClassification) => {
    if (!statement || result) return;
    playClick();
    const correct = choice === statement.classification;
    if (correct) {
      playCorrect();
      setScore(total => total + POINTS_PER_CORRECT_ANSWER);
      setCorrectCount(total => total + 1);
      const nextStreak = currentStreak + 1;
      setCurrentStreak(nextStreak);
      setBestStreak(best => Math.max(best, nextStreak));
    } else {
      playWrong();
      setCurrentStreak(0);
    }
    setAnswers(current => [...current, { questionId: statement.id, isCorrect: correct }]);
    setSessionAnswers(current => [...current, {
      itemId: statement.id,
      timeMs: 0,
      choiceIndex: ANSWER_CHOICES.indexOf(choice),
    }]);
    setResult({ selected: choice, correct });
  };

  const finishGame = () => {
    if (resultsProcessed.current) return;
    resultsProcessed.current = true;
    const now = new Date();
    const rewards = calculateRoundRewards(progress, {
      type: 'standard',
      id: 'is-it-biblical',
      weekKey: getWeekKey(now),
      today: getLocalDateKey(now),
      previousDay: getPreviousLocalDateKey(now),
      correctAnswers: correctCount,
      totalQuestions: statements.length,
      bestQuestionStreak: bestStreak,
      answers,
      questions: statements.map(item => ({ id: item.id, category: 'bible' })),
    });
    setProgress(recordGameResult(rewards.progress, {
      gameId: 'is-it-biblical',
      title: 'Is It Biblical?',
      category: 'bible',
      score,
      correctAnswers: correctCount,
      totalQuestions: statements.length,
      xpEarned: rewards.xpEarned,
      challengeId,
    }));
    void submitBackendSession(sessionAnswers, challengeId);
    setEarnedXp(rewards.xpEarned);
    setFinished(true);
  };

  const advance = () => {
    playClick();
    if (questionIndex + 1 >= statements.length) {
      finishGame();
      return;
    }
    setQuestionIndex(index => index + 1);
    setResult(null);
  };

  const restart = () => {
    playClick();
    resetRecordGuard();
    setStatements(chooseStatements(challengeItems));
    setQuestionIndex(0);
    setResult(null);
    setScore(0);
    setCorrectCount(0);
    setCurrentStreak(0);
    setBestStreak(0);
    setAnswers([]);
    setSessionAnswers([]);
    setFinished(false);
    setEarnedXp(0);
    resultsProcessed.current = false;
    void beginSession({ mode: 'ranked', challengeId });
  };

  if (finished) {
    return (
      <GameSummary
        title="Round complete!"
        message={`You classified ${correctCount} of ${statements.length} statements correctly.`}
        score={score}
        xp={earnedXp}
        correct={correctCount}
        total={statements.length}
        onReplay={restart}
        challengeId={challengeId}
        challengeScoreSync={challengeScoreSync}
      />
    );
  }

  if (challengeId && (!challengeItems?.length || statements.length !== challengeItems.length)) {
    return (
      <GameSummary
        title="Challenge unavailable"
        message="The shared statements are missing or no longer available."
        score={0}
        xp={0}
      />
    );
  }

  if (!statement) return null;

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Return to game library"
          style={styles.backButton}
          onPress={() => router.replace('/(tabs)/games')}
        >
          <ArrowLeft size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <View style={styles.topBarCopy}>
          <Text style={styles.topTitle}>Is It Biblical?</Text>
          <Text style={styles.topSubtitle}>Check the text. Consider the context.</Text>
        </View>
        <View style={styles.scoreBadge}>
          <Trophy size={14} color={COLORS.primaryDark} />
          <Text style={styles.scoreBadgeText}>{score}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.gameContent} showsVerticalScrollIndicator={false}>
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>STATEMENT {questionIndex + 1} OF {statements.length}</Text>
          <Text style={styles.pointsHint}>+{POINTS_PER_CORRECT_ANSWER} points</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${((questionIndex + 1) / statements.length) * 100}%` }]} />
        </View>
        <QuestionSlide slideKey={questionIndex} style={{ gap: SPACING.lg }}>

          <View style={styles.statementCard}>
            <Text style={styles.cardEyebrow}>WHAT DOES THE TEXT SAY?</Text>
            <Text style={styles.statementText}>{statement.statement}</Text>
            <Text style={styles.cardHint}>Choose the best classification. Some statements need context.</Text>
          </View>

          <View style={styles.choices}>
            {ANSWER_CHOICES.map(choice => {
              const isSelected = result?.selected === choice;
              const isAnswer = result?.correct && isSelected;
              const isMissedAnswer = result && choice === statement.classification;
              return (
                <TouchableOpacity
                  key={choice}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled: Boolean(result) }}
                  style={[
                    styles.choiceButton,
                    isSelected && styles.choiceSelected,
                    isSelected && result && !result.correct && styles.choiceIncorrect,
                    isAnswer && styles.choiceCorrect,
                    isMissedAnswer && !isSelected && styles.choiceReveal,
                  ]}
                  onPress={() => selectAnswer(choice)}
                  disabled={Boolean(result)}
                  activeOpacity={0.8}
                >
                  <Text style={[
                    styles.choiceText,
                    (isSelected || isMissedAnswer) && styles.choiceTextEmphasis,
                  ]}>
                    {choice}
                  </Text>
                  {result && choice === statement.classification && (
                    <CheckCircle2 size={18} color={COLORS.green} />
                  )}
                  {result && isSelected && !result.correct && (
                    <XCircle size={18} color={COLORS.red} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {result && (
            <View style={[styles.explanationCard, result.correct ? styles.explanationCorrect : styles.explanationIncorrect]}>
              <View style={styles.explanationHeading}>
                {result.correct
                  ? <CheckCircle2 size={20} color={COLORS.green} />
                  : <XCircle size={20} color={COLORS.red} />}
                <Text style={styles.explanationTitle}>
                  {result.correct ? 'Correct classification' : `Best answer: ${statement.classification}`}
                </Text>
              </View>
              <Text style={styles.explanationText}>{statement.explanation}</Text>
              {statement.references.length > 0 && (
                <Text style={styles.referencesText}>KJV references: {statement.references.join(' · ')}</Text>
              )}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={questionIndex + 1 === statements.length ? 'Finish round' : 'Next statement'}
                style={styles.nextButton}
                onPress={advance}
              >
                <Text style={styles.nextButtonText}>
                  {questionIndex + 1 === statements.length ? 'See results' : 'Next statement'}
                </Text>
                <ChevronRight size={18} color={COLORS.dark} />
              </TouchableOpacity>
            </View>
          )}
        </QuestionSlide>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  topBar: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    borderRadius: 13,
  },
  topBarCopy: { flex: 1 },
  topTitle: { fontSize: 18, fontWeight: '900', color: COLORS.dark },
  topSubtitle: { marginTop: 2, fontSize: 11, color: COLORS.gray },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  scoreBadgeText: { fontSize: 13, fontWeight: '700', color: COLORS.dark, ...TABULAR_NUMS },
  gameContent: { width: '100%', maxWidth: 760, alignSelf: 'center', flexGrow: 1, padding: SPACING.lg, gap: SPACING.lg },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressText: { color: COLORS.gray, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  pointsHint: { color: COLORS.primaryDark, fontSize: 11, fontWeight: '800' },
  progressTrack: { height: 7, backgroundColor: COLORS.border, borderRadius: 6, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 6 },
  statementCard: {
    alignItems: 'center',
    backgroundColor: COLORS.dark,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#343A48',
    padding: SPACING.xl,
    ...SHADOWS.md,
  },
  cardEyebrow: { fontSize: 10, fontWeight: '900', color: '#F8C96A', letterSpacing: 1.1 },
  statementText: { marginTop: SPACING.md, fontSize: 22, lineHeight: 31, fontWeight: '800', color: COLORS.white, textAlign: 'center' },
  cardHint: { marginTop: SPACING.md, fontSize: 12, lineHeight: 17, color: '#CDD0D8', textAlign: 'center' },
  choices: { gap: SPACING.sm },
  choiceButton: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    borderColor: COLORS.border,
    borderBottomColor: COLORS.borderDark,
    borderRadius: 16,
    paddingHorizontal: SPACING.lg,
    ...SHADOWS.sm,
  },
  choiceSelected: { borderColor: COLORS.blue, backgroundColor: COLORS.blueLight },
  choiceIncorrect: { borderColor: COLORS.red, backgroundColor: COLORS.redLight },
  choiceCorrect: { borderColor: COLORS.green, backgroundColor: COLORS.greenLight },
  choiceReveal: { borderColor: COLORS.green, backgroundColor: COLORS.greenLight },
  choiceText: { fontSize: 15, fontWeight: '800', color: COLORS.dark },
  choiceTextEmphasis: { fontWeight: '900' },
  explanationCard: { gap: SPACING.sm, borderWidth: 1, borderRadius: 18, padding: SPACING.lg },
  explanationCorrect: { backgroundColor: COLORS.greenLight, borderColor: '#B7E2C2' },
  explanationIncorrect: { backgroundColor: COLORS.orangeLight, borderColor: '#FCD8BA' },
  explanationHeading: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  explanationTitle: { flex: 1, fontSize: 14, fontWeight: '900', color: COLORS.dark },
  explanationText: { color: COLORS.gray, fontSize: 12, lineHeight: 18 },
  referencesText: { color: COLORS.blueDark, fontSize: 11, fontWeight: '800', lineHeight: 17 },
  nextButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: COLORS.white,
    borderRadius: 13,
    marginTop: SPACING.xs,
  },
  nextButtonText: { color: COLORS.dark, fontSize: 13, fontWeight: '900' },
  finishedContent: { width: '100%', maxWidth: 760, alignSelf: 'center', flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl, gap: SPACING.md },
  finishIcon: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 26 },
  finishTitle: { fontSize: 24, fontWeight: '900', color: COLORS.dark },
  finishSubtitle: { fontSize: 13, color: COLORS.gray, textAlign: 'center' },
  finalScoreCard: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    padding: SPACING.xl,
    ...SHADOWS.sm,
  },
  finalScoreLabel: { color: COLORS.gray, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  finalScore: { marginTop: 4, color: COLORS.dark, fontSize: 44, fontWeight: '900' },
  xpText: { marginTop: 4, color: COLORS.primaryDark, fontSize: 13, fontWeight: '900' },
  statsRow: { width: '100%', flexDirection: 'row', gap: SPACING.sm },
  statBox: { flex: 1, alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 14, padding: SPACING.md },
  statValue: { color: COLORS.dark, fontSize: 15, fontWeight: '900' },
  statLabel: { marginTop: 3, color: COLORS.gray, fontSize: 10, fontWeight: '700' },
  primaryButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingHorizontal: SPACING.lg,
  },
  primaryButtonText: { color: COLORS.white, fontSize: 14, fontWeight: '900' },
  secondaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.lg },
  secondaryButtonText: { color: COLORS.gray, fontSize: 13, fontWeight: '800' },
});
