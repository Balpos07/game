import React, { useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
TouchableOpacity,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, ChevronRight, Flame, Lightbulb, RotateCcw, Send, Trophy, XCircle } from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { GameSummary } from '@/components/games/GameFrame';
import { useGameProgress } from '@/hooks/useGameProgress';
import {
  calculateRoundRewards,
  getLocalDateKey,
  getPreviousLocalDateKey,
  getWeekKey,
  recordGameResult,
} from '@/lib/playerProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { WHO_AM_I_CHARACTERS, type WhoAmICharacter } from '@/data/who-am-i';

const QUESTIONS_PER_ROUND = 5;
const MAX_ATTEMPTS = 3;
const POINTS_BY_CLUE = [300, 200, 100] as const;

type GuessResult = 'correct' | 'missed' | null;
type AnswerRecord = { questionId: string; isCorrect: boolean };

function normalizeGuess(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function chooseCharacters(itemIds?: string[]) {
  if (itemIds?.length) {
    const charactersById = new Map(WHO_AM_I_CHARACTERS.map(item => [item.id, item]));
    return itemIds
      .map(id => charactersById.get(id))
      .filter((item): item is WhoAmICharacter => Boolean(item))
      .slice(0, QUESTIONS_PER_ROUND);
  }
  const shuffled = [...WHO_AM_I_CHARACTERS];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, Math.min(QUESTIONS_PER_ROUND, shuffled.length));
}

function isCorrectGuess(guess: string, character: WhoAmICharacter) {
  const normalizedGuess = normalizeGuess(guess);
  return normalizedGuess.length > 0 && character.acceptedAnswers.some(
    answer => normalizeGuess(answer) === normalizedGuess,
  );
}

export default function WhoAmIGameScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ challengeId?: string | string[]; itemIds?: string | string[] }>();
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  const rawItemIds = Array.isArray(params.itemIds) ? params.itemIds[0] : params.itemIds;
  const challengeItems = rawItemIds ? rawItemIds.split(',').filter(Boolean) : undefined;
  const {
    progress,
    setProgress,
    challengeScoreSync,
    submitChallengeScore,
    resetRecordGuard,
  } = useGameProgress({ gameId: 'who-am-i', title: 'Who Am I?', category: 'mixed' });
  const { playClick, playCorrect, playWrong } = useSoundEffects();
  const [characters, setCharacters] = useState(() => chooseCharacters(challengeItems));
  const [questionIndex, setQuestionIndex] = useState(0);
  const [clueIndex, setClueIndex] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState(MAX_ATTEMPTS);
  const [guess, setGuess] = useState('');
  const [result, setResult] = useState<GuessResult>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [finished, setFinished] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const resultsProcessed = useRef(false);

  const character = characters[questionIndex];
  const clue = useMemo(() => character?.clues[clueIndex], [character, clueIndex]);

  const submitGuess = () => {
    if (!character || result || !guess.trim()) return;
    playClick();

    if (isCorrectGuess(guess, character)) {
      playCorrect();
      const points = POINTS_BY_CLUE[clueIndex];
      setScore(total => total + points);
      setCorrectCount(total => total + 1);
      const nextStreak = currentStreak + 1;
      setCurrentStreak(nextStreak);
      setBestStreak(best => Math.max(best, nextStreak));
      setAnswers(current => [...current, { questionId: character.id, isCorrect: true }]);
      setResult('correct');
    } else {
      playWrong();
      setCurrentStreak(0);
      const nextAttempts = attemptsLeft - 1;
      setAttemptsLeft(nextAttempts);
      setGuess('');
      if (nextAttempts === 0) {
        setAnswers(current => [...current, { questionId: character.id, isCorrect: false }]);
        setResult('missed');
      } else {
        setClueIndex(index => Math.min(index + 1, character.clues.length - 1));
      }
    }
  };

  const finishGame = () => {
    if (resultsProcessed.current) return;
    resultsProcessed.current = true;
    const now = new Date();
    const rewards = calculateRoundRewards(progress, {
      type: 'standard',
      id: 'who-am-i',
      weekKey: getWeekKey(now),
      today: getLocalDateKey(now),
      previousDay: getPreviousLocalDateKey(now),
      correctAnswers: correctCount,
      totalQuestions: characters.length,
      bestQuestionStreak: bestStreak,
      answers,
      questions: characters.map(item => ({ id: item.id, category: 'general' })),
    });
    setProgress(recordGameResult(rewards.progress, {
      gameId: 'who-am-i',
      title: 'Who Am I?',
      category: 'mixed',
      score,
      correctAnswers: correctCount,
      totalQuestions: characters.length,
      xpEarned: rewards.xpEarned,
      challengeId,
    }));
    submitChallengeScore(score, correctCount, characters.length, challengeId);
    setEarnedXp(rewards.xpEarned);
    setFinished(true);
  };

  const advance = () => {
    playClick();
    if (questionIndex + 1 >= characters.length) {
      finishGame();
      return;
    }
    setQuestionIndex(index => index + 1);
    setClueIndex(0);
    setAttemptsLeft(MAX_ATTEMPTS);
    setGuess('');
    setResult(null);
  };

  const restart = () => {
    playClick();
    resetRecordGuard();
    setCharacters(chooseCharacters(challengeItems));
    setQuestionIndex(0);
    setClueIndex(0);
    setAttemptsLeft(MAX_ATTEMPTS);
    setGuess('');
    setResult(null);
    setScore(0);
    setCorrectCount(0);
    setCurrentStreak(0);
    setBestStreak(0);
    setAnswers([]);
    setFinished(false);
    setEarnedXp(0);
    resultsProcessed.current = false;
  };

  if (finished) {
    return (
      <GameSummary
        title="Round complete!"
        message={`You uncovered ${correctCount} of ${characters.length} identities.`}
        score={score}
        xp={earnedXp}
        correct={correctCount}
        total={characters.length}
        onReplay={restart}
        challengeId={challengeId}
        challengeScoreSync={challengeScoreSync}
      />
    );
  }

  if (challengeId && (!challengeItems?.length || characters.length !== challengeItems.length)) {
    return (
      <GameSummary
        title="Challenge unavailable"
        message="The shared identities are missing or no longer available."
        score={0}
        xp={0}
      />
    );
  }

  if (!character) return null;

  return (
    <SafeAreaView style={styles.safeArea}>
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
          <Text style={styles.topTitle}>Who Am I?</Text>
          <Text style={styles.topSubtitle}>Clues get easier; points get smaller.</Text>
        </View>
        <View style={styles.scoreBadge}>
          <Trophy size={14} color={COLORS.primaryDark} />
          <Text style={styles.scoreBadgeText}>{score}</Text>
        </View>
      </View>

      {finished ? (
        <ScrollView contentContainerStyle={styles.finishedContent}>
          <View style={styles.finishIcon}>
            <Trophy size={36} color={COLORS.primaryDark} />
          </View>
          <Text style={styles.finishTitle}>Round complete!</Text>
          <Text style={styles.finishSubtitle}>You uncovered {correctCount} of {characters.length} identities.</Text>
          <View style={styles.finalScoreCard}>
            <Text style={styles.finalScoreLabel}>FINAL SCORE</Text>
            <Text style={styles.finalScore}>{score}</Text>
            <Text style={styles.xpText}>+{earnedXp} XP earned</Text>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{correctCount}/{characters.length}</Text>
              <Text style={styles.statLabel}>Solved</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{Math.round((correctCount / characters.length) * 100)}%</Text>
              <Text style={styles.statLabel}>Accuracy</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}><Flame size={15} color={COLORS.orange} /> {bestStreak}</Text>
              <Text style={styles.statLabel}>Best streak</Text>
            </View>
          </View>
          <TouchableOpacity accessibilityRole="button" style={styles.primaryButton} onPress={restart}>
            <RotateCcw size={17} color={COLORS.white} />
            <Text style={styles.primaryButtonText}>Play another round</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.secondaryButton}
            onPress={() => router.replace('/(tabs)/games')}
          >
            <Text style={styles.secondaryButtonText}>Back to Games</Text>
          </TouchableOpacity>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.gameContent} keyboardShouldPersistTaps="handled">
          <View style={styles.progressRow}>
            <Text style={styles.progressText}>MYSTERY {questionIndex + 1} OF {characters.length}</Text>
            <Text style={styles.categoryText}>{character.category}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${((questionIndex + 1) / characters.length) * 100}%` }]} />
          </View>

          <View style={styles.mysteryCard}>
            <View style={styles.cardIcon}>
              <Lightbulb size={24} color={COLORS.primaryDark} />
            </View>
            <Text style={styles.cardEyebrow}>WHO AM I?</Text>
            <Text style={styles.cardTitle}>Read the clue. Name the person.</Text>
            <Text style={styles.clueCount}>Clue {clueIndex + 1} of {character.clues.length}</Text>
            <Text style={styles.clueText}>{clue}</Text>
            <View style={styles.attemptRow}>
              <Text style={styles.attemptLabel}>Attempts left</Text>
              <View style={styles.attemptDots}>
                {Array.from({ length: MAX_ATTEMPTS }, (_, index) => (
                  <View key={index} style={[styles.attemptDot, index >= attemptsLeft && styles.attemptDotUsed]} />
                ))}
              </View>
              <Text style={styles.pointsHint}>{POINTS_BY_CLUE[clueIndex]} pts if correct</Text>
            </View>
          </View>

          {result ? (
            <View style={[styles.resultCard, result === 'correct' ? styles.correctCard : styles.missedCard]}>
              {result === 'correct'
                ? <CheckCircle2 size={22} color={COLORS.green} />
                : <XCircle size={22} color={COLORS.red} />}
              <View style={styles.resultCopy}>
                <Text style={styles.resultTitle}>
                  {result === 'correct' ? `That's right — ${character.answer}!` : `The answer was ${character.answer}.`}
                </Text>
                <Text style={styles.resultExplanation}>{character.explanation}</Text>
                {character.references && (
                  <Text style={styles.referenceText}>Read more: {character.references.join(' · ')}</Text>
                )}
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={questionIndex + 1 === characters.length ? 'Finish round' : 'Next mystery'}
                style={styles.nextButton}
                onPress={advance}
              >
                <ChevronRight size={20} color={COLORS.dark} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.answerCard}>
              <Text style={styles.answerLabel}>YOUR GUESS</Text>
              <TextInput
                accessibilityLabel="Enter your guess"
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="send"
                onSubmitEditing={submitGuess}
                placeholder="Type a name..."
                placeholderTextColor={COLORS.grayLight}
                style={styles.answerInput}
                value={guess}
                onChangeText={setGuess}
              />
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.primaryButton, !guess.trim() && styles.disabledButton]}
                onPress={submitGuess}
                disabled={!guess.trim()}
              >
                <Send size={16} color={COLORS.white} />
                <Text style={styles.primaryButtonText}>Lock in answer</Text>
              </TouchableOpacity>
            </View>
          )}
          <Text style={styles.footerTip}>Take your time to think it through — each wrong guess reveals another clue.</Text>
        </ScrollView>
      )}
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
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  scoreBadgeText: { fontSize: 13, fontWeight: '900', color: COLORS.dark },
  gameContent: { width: '100%', maxWidth: 760, alignSelf: 'center', flexGrow: 1, padding: SPACING.lg, gap: SPACING.lg },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressText: { color: COLORS.gray, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  categoryText: { color: COLORS.blueDark, fontSize: 11, fontWeight: '800' },
  progressTrack: { height: 7, backgroundColor: COLORS.border, borderRadius: 6, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 6 },
  mysteryCard: {
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    ...SHADOWS.md,
  },
  cardIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 18,
    marginBottom: SPACING.md,
  },
  cardEyebrow: { fontSize: 10, fontWeight: '900', color: COLORS.primaryDark, letterSpacing: 1.2 },
  cardTitle: { marginTop: 5, fontSize: 18, fontWeight: '900', color: COLORS.dark, textAlign: 'center' },
  clueCount: { marginTop: SPACING.lg, fontSize: 11, fontWeight: '800', color: COLORS.blueDark },
  clueText: { marginTop: SPACING.sm, fontSize: 19, lineHeight: 28, fontWeight: '700', color: COLORS.dark, textAlign: 'center' },
  attemptRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingTop: SPACING.md,
    marginTop: SPACING.lg,
  },
  attemptLabel: { fontSize: 11, fontWeight: '700', color: COLORS.gray },
  attemptDots: { flexDirection: 'row', gap: 5 },
  attemptDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.green },
  attemptDotUsed: { backgroundColor: COLORS.border },
  pointsHint: { fontSize: 10, fontWeight: '800', color: COLORS.primaryDark },
  answerCard: {
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    padding: SPACING.lg,
  },
  answerLabel: { color: COLORS.gray, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  answerInput: {
    minHeight: 50,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: SPACING.md,
    fontSize: 16,
    color: COLORS.dark,
  },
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
  disabledButton: { opacity: 0.5 },
  primaryButtonText: { color: COLORS.white, fontSize: 14, fontWeight: '900' },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    borderRadius: 18,
    borderWidth: 1,
    padding: SPACING.md,
  },
  correctCard: { backgroundColor: COLORS.greenLight, borderColor: '#B7E2C2' },
  missedCard: { backgroundColor: COLORS.redLight, borderColor: '#F2C2BE' },
  resultCopy: { flex: 1, gap: 5 },
  resultTitle: { color: COLORS.dark, fontSize: 14, fontWeight: '900' },
  resultExplanation: { color: COLORS.gray, fontSize: 12, lineHeight: 18 },
  referenceText: { color: COLORS.blueDark, fontSize: 11, fontWeight: '700', lineHeight: 17 },
  nextButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
  },
  footerTip: { color: COLORS.gray, fontSize: 11, lineHeight: 17, textAlign: 'center' },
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
  secondaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.lg },
  secondaryButtonText: { color: COLORS.gray, fontSize: 13, fontWeight: '800' },
});
