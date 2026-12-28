import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,

  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '@/components/AppText';
import { BookOpenCheck, CheckCircle2, Clock3 } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { GameFrame, GameSummary } from '@/components/games/GameFrame';
import { QuestionSlide, TimerBar } from '@/components/ui';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { SCRIPTURE_COMPLETIONS, type ScriptureCompletion } from '@/data/complete-scripture';
import { useGameProgress } from '@/hooks/useGameProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import type { SessionAnswer } from '@/lib/api';
import type { RoundAnswer } from '@/lib/playerProgress';

const ROUND_SIZE = 5;
const ROUND_SECONDS = 15;

type ChoiceResult = { selected: number | null; correct: boolean; timedOut: boolean } | null;

function chooseVerses(itemIds?: string[]) {
  if (itemIds?.length) {
    const versesById = new Map(SCRIPTURE_COMPLETIONS.map(item => [item.id, item]));
    return itemIds
      .map(id => versesById.get(id))
      .filter((item): item is ScriptureCompletion => Boolean(item))
      .slice(0, ROUND_SIZE);
  }
  const shuffled = [...SCRIPTURE_COMPLETIONS];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, Math.min(ROUND_SIZE, shuffled.length));
}

export default function CompleteScriptureScreen() {
  const params = useLocalSearchParams<{ challengeId?: string | string[]; itemIds?: string | string[] }>();
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  const rawItemIds = Array.isArray(params.itemIds) ? params.itemIds[0] : params.itemIds;
  const challengeItems = rawItemIds ? rawItemIds.split(',').filter(Boolean) : undefined;
  const [verses, setVerses] = useState(() => chooseVerses(challengeItems));
  const [questionIndex, setQuestionIndex] = useState(0);
  const [result, setResult] = useState<ChoiceResult>(null);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answers, setAnswers] = useState<RoundAnswer[]>([]);
  const [sessionAnswers, setSessionAnswers] = useState<SessionAnswer[]>([]);
  const [finished, setFinished] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const answerRef = useRef<ChoiceResult>(null);
  const timeLeftRef = useRef(ROUND_SECONDS);
  const { playClick, playCorrect, playWrong } = useSoundEffects();
  const { ready, challengeScoreSync, beginSession, saveScoredResult, resetRecordGuard } = useGameProgress({
    gameId: 'complete-scripture',
    title: 'Complete the Scripture',
    category: 'bible',
  });

  useEffect(() => {
    if (ready) void beginSession({ mode: 'ranked', challengeId });
  }, [beginSession, challengeId, ready]);
  const verse = verses[questionIndex];

  const submitAnswer = useCallback((selected: number | null, timedOut = false) => {
    const currentVerse: ScriptureCompletion | undefined = verses[questionIndex];
    if (!currentVerse || answerRef.current) return;
    const correct = !timedOut && selected === currentVerse.correctOption;
    const nextResult = { selected, correct, timedOut };
    answerRef.current = nextResult;
    setResult(nextResult);

    if (correct) {
      playCorrect();
      setScore(total => total + 100 + timeLeftRef.current * 4);
      setCorrectCount(total => total + 1);
      const nextStreak = currentStreak + 1;
      setCurrentStreak(nextStreak);
      setBestStreak(best => Math.max(best, nextStreak));
    } else {
      playWrong();
      setCurrentStreak(0);
    }

    setAnswers(current => [...current, { questionId: currentVerse.id, isCorrect: correct }]);
    setSessionAnswers(current => [...current, {
      itemId: currentVerse.id,
      timeMs: Math.max(0, (ROUND_SECONDS - timeLeftRef.current) * 1000),
      ...(selected !== null ? { choiceIndex: selected } : {}),
    }]);
  }, [currentStreak, playCorrect, playWrong, questionIndex, verses]);

  useEffect(() => {
    if (!verse || result || finished || !ready) return undefined;
    let remaining = ROUND_SECONDS;
    timeLeftRef.current = remaining;
    setTimeLeft(remaining);
    const interval = setInterval(() => {
      remaining -= 1;
      timeLeftRef.current = remaining;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        submitAnswer(null, true);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [finished, questionIndex, ready, result, submitAnswer, verse]);

  const finishRound = () => {
    try {
      const xp = saveScoredResult({
        score,
        correctAnswers: correctCount,
        totalQuestions: verses.length,
        bestStreak,
        answers,
        challengeId,
        sessionAnswers,
      });
      setEarnedXp(xp);
      setSaveError(null);
      setFinished(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Your result could not be saved.');
    }
  };

  const advance = () => {
    playClick();
    if (questionIndex + 1 >= verses.length) {
      finishRound();
      return;
    }
    answerRef.current = null;
    setQuestionIndex(index => index + 1);
    setResult(null);
    setTimeLeft(ROUND_SECONDS);
    timeLeftRef.current = ROUND_SECONDS;
  };

  const restart = () => {
    playClick();
    resetRecordGuard();
    setVerses(chooseVerses(challengeItems));
    setQuestionIndex(0);
    answerRef.current = null;
    setResult(null);
    setTimeLeft(ROUND_SECONDS);
    timeLeftRef.current = ROUND_SECONDS;
    setScore(0);
    setCorrectCount(0);
    setCurrentStreak(0);
    setBestStreak(0);
    setAnswers([]);
    setSessionAnswers([]);
    setFinished(false);
    setEarnedXp(0);
    setSaveError(null);
    void beginSession({ mode: 'ranked', challengeId });
  };

  if (finished) {
    return (
      <GameSummary
        title="Scripture complete!"
        message={`You completed ${correctCount} of ${verses.length} verses correctly.`}
        score={score}
        xp={earnedXp}
        correct={correctCount}
        total={verses.length}
        onReplay={restart}
        challengeId={challengeId}
        challengeScoreSync={challengeScoreSync}
      />
    );
  }

  if (challengeId && (!challengeItems?.length || verses.length !== challengeItems.length)) {
    return (
      <GameSummary
        title="Challenge unavailable"
        message="The shared scripture prompts are missing or no longer available."
        score={0}
        xp={0}
      />
    );
  }

  return (
    <GameFrame
      title="Complete the Scripture"
      subtitle="Recall a missing word, then see the verse and its context."
      current={questionIndex + 1}
      total={verses.length}
      score={score}
    >
      {!ready ? (
        <View style={styles.loading}>
          <ActivityIndicator color={COLORS.primaryDark} />
          <Text style={styles.loadingText}>Preparing your saved progress…</Text>
        </View>
      ) : verse ? (
        <>
          <TimerBar timeLeft={timeLeft} totalTime={ROUND_SECONDS} label={verse.reference} />
          <QuestionSlide slideKey={questionIndex} style={{ gap: SPACING.lg }}>
          <View style={styles.verseCard}>
            <View style={styles.bookIcon}><BookOpenCheck size={20} color={COLORS.primaryDark} /></View>
            <Text style={styles.eyebrow}>FILL IN THE MISSING WORD</Text>
            <Text style={styles.verseText}>{verse.beginning}</Text>
          </View>
          <View style={styles.options}>
            {verse.options.map((option, index) => {
              const isSelected = result?.selected === index;
              const isCorrectOption = result && index === verse.correctOption;
              return (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled: Boolean(result) }}
                  key={`${verse.id}-${option}`}
                  style={[
                    styles.option,
                    isSelected && styles.optionSelected,
                    isCorrectOption && styles.optionCorrect,
                  ]}
                  disabled={Boolean(result)}
                  onPress={() => submitAnswer(index)}
                >
                  <View style={[styles.optionLetterBadge, isCorrectOption && styles.optionLetterBadgeCorrect]}>
                    <Text style={[styles.optionLetter, isCorrectOption && styles.optionLetterCorrect]}>
                      {String.fromCharCode(65 + index)}
                    </Text>
                  </View>
                  <Text style={styles.optionText}>{option}</Text>
                  {isCorrectOption && <CheckCircle2 size={18} color={COLORS.green} />}
                </TouchableOpacity>
              );
            })}
          </View>
          {result && (
            <View style={[styles.feedback, result.correct ? styles.feedbackCorrect : styles.feedbackWrong]}>
              <Text style={styles.feedbackTitle}>
                {result.timedOut
                  ? `Time’s up — the missing word was “${verse.missing}.”`
                  : result.correct
                    ? 'Correct — nicely recalled!'
                    : `The missing word was “${verse.missing}.”`}
              </Text>
              <Text style={styles.completion}>{verse.completion}</Text>
              <Text style={styles.context}>{verse.context}</Text>
              <Text style={styles.referenceFull}>KJV · {verse.reference}</Text>
              {questionIndex + 1 === verses.length && saveError && (
                <Text accessibilityRole="alert" style={styles.errorText}>{saveError}</Text>
              )}
              <TouchableOpacity accessibilityRole="button" style={styles.nextButton} onPress={advance}>
                <Text style={styles.nextText}>{questionIndex + 1 === verses.length ? 'Finish round' : 'Next verse'}</Text>
              </TouchableOpacity>
            </View>
          )}
          </QuestionSlide>
        </>
      ) : null}
    </GameFrame>
  );
}

const styles = StyleSheet.create({
  loading: { minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: SPACING.sm },
  loadingText: { color: COLORS.gray, fontSize: 12 },
  timerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    ...SHADOWS.sm,
  },
  timerText: { color: COLORS.blueDark, fontSize: 17, fontWeight: '900' },
  timerUrgent: { color: COLORS.red },
  reference: { color: COLORS.gray, fontSize: 11, fontWeight: '800', marginLeft: SPACING.sm },
  verseCard: {
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    padding: SPACING.xl,
    ...SHADOWS.md,
  },
  bookIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 14 },
  eyebrow: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  verseText: { color: COLORS.dark, fontSize: 20, lineHeight: 30, fontWeight: '800', textAlign: 'center' },
  options: { gap: SPACING.sm },
  option: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    borderColor: COLORS.border,
    borderBottomColor: COLORS.borderDark,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...SHADOWS.sm,
  },
  optionSelected: { borderColor: COLORS.blue, backgroundColor: COLORS.blueLight },
  optionCorrect: { borderColor: COLORS.green, backgroundColor: COLORS.greenLight },
  optionLetterBadge: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.blueLight },
  optionLetterBadgeCorrect: { backgroundColor: COLORS.green },
  optionLetter: { color: COLORS.blueDark, fontSize: 12, fontWeight: '700' },
  optionLetterCorrect: { color: COLORS.white },
  optionText: { flex: 1, color: COLORS.dark, fontSize: 14, fontWeight: '600' },
  feedback: { gap: SPACING.sm, borderWidth: 1, borderRadius: 18, padding: SPACING.lg },
  feedbackCorrect: { backgroundColor: COLORS.greenLight, borderColor: '#B7E2C2' },
  feedbackWrong: { backgroundColor: COLORS.orangeLight, borderColor: '#FCD8BA' },
  feedbackTitle: { color: COLORS.dark, fontSize: 14, fontWeight: '900' },
  completion: { color: COLORS.dark, fontSize: 14, lineHeight: 21, fontWeight: '800' },
  context: { color: COLORS.gray, fontSize: 12, lineHeight: 18 },
  referenceFull: { color: COLORS.blueDark, fontSize: 11, fontWeight: '900' },
  errorText: { color: COLORS.redDark, fontSize: 12, fontWeight: '800' },
  nextButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderRadius: 13 },
  nextText: { color: COLORS.dark, fontSize: 13, fontWeight: '900' },
});
