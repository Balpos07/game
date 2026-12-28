import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,

  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '@/components/AppText';
import { CheckCircle2, Clock3, XCircle } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { GameFrame, GameSummary } from '@/components/games/GameFrame';
import { QuestionSlide, TimerBar } from '@/components/ui';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { BIBLE_BLUFF_PROMPTS, type BibleBluffPrompt } from '@/data/bible-or-bluff';
import { useGameProgress } from '@/hooks/useGameProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import type { SessionAnswer } from '@/lib/api';
import type { RoundAnswer } from '@/lib/playerProgress';

const ROUND_SIZE = 5;
const ROUND_SECONDS = 10;

type AnswerState = { selected: boolean | null; correct: boolean; timedOut: boolean } | null;

function choosePrompts(itemIds?: string[]) {
  if (itemIds?.length) {
    const promptsById = new Map(BIBLE_BLUFF_PROMPTS.map(item => [item.id, item]));
    return itemIds
      .map(id => promptsById.get(id))
      .filter((item): item is BibleBluffPrompt => Boolean(item))
      .slice(0, ROUND_SIZE);
  }
  const shuffled = [...BIBLE_BLUFF_PROMPTS];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, Math.min(ROUND_SIZE, shuffled.length));
}

export default function BibleOrBluffScreen() {
  const params = useLocalSearchParams<{ challengeId?: string | string[]; itemIds?: string | string[] }>();
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  const rawItemIds = Array.isArray(params.itemIds) ? params.itemIds[0] : params.itemIds;
  const challengeItems = rawItemIds ? rawItemIds.split(',').filter(Boolean) : undefined;
  const [prompts, setPrompts] = useState(() => choosePrompts(challengeItems));
  const [questionIndex, setQuestionIndex] = useState(0);
  const [result, setResult] = useState<AnswerState>(null);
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
  const answerRef = useRef(result);
  const timeLeftRef = useRef(ROUND_SECONDS);
  const { playClick, playCorrect, playWrong } = useSoundEffects();
  const { ready, challengeScoreSync, beginSession, saveScoredResult, resetRecordGuard } = useGameProgress({
    gameId: 'bible-or-bluff',
    title: 'Bible or Bluff?',
    category: 'bible',
  });

  useEffect(() => {
    if (ready) void beginSession({ mode: 'ranked', challengeId });
  }, [beginSession, challengeId, ready]);

  const prompt = prompts[questionIndex];

  const submitAnswer = useCallback((selected: boolean | null, timedOut = false) => {
    const currentPrompt: BibleBluffPrompt | undefined = prompts[questionIndex];
    if (!currentPrompt || answerRef.current) return;
    const correct = !timedOut && selected === currentPrompt.isBiblical;
    const nextResult = { selected, correct, timedOut };
    answerRef.current = nextResult;
    setResult(nextResult);

    if (correct) {
      playCorrect();
      const points = 100 + timeLeftRef.current * 5;
      setScore(total => total + points);
      setCorrectCount(total => total + 1);
      const nextStreak = currentStreak + 1;
      setCurrentStreak(nextStreak);
      setBestStreak(best => Math.max(best, nextStreak));
    } else {
      playWrong();
      setCurrentStreak(0);
    }

    setAnswers(current => [...current, { questionId: currentPrompt.id, isCorrect: correct }]);
    setSessionAnswers(current => [...current, {
      itemId: currentPrompt.id,
      timeMs: Math.max(0, (ROUND_SECONDS - timeLeftRef.current) * 1000),
      ...(selected !== null ? { choiceIndex: selected ? 0 : 1 } : {}),
    }]);
  }, [currentStreak, playCorrect, playWrong, prompts, questionIndex]);

  useEffect(() => {
    if (!prompt || result || finished || !ready) return undefined;
    let remaining = ROUND_SECONDS;
    timeLeftRef.current = remaining;
    setTimeLeft(ROUND_SECONDS);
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
  }, [finished, prompt, questionIndex, ready, result, submitAnswer]);

  const finishRound = () => {
    try {
      const xp = saveScoredResult({
        score,
        correctAnswers: correctCount,
        totalQuestions: prompts.length,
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
    if (questionIndex + 1 >= prompts.length) {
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
    setPrompts(choosePrompts(challengeItems));
    setQuestionIndex(0);
    answerRef.current = null;
    setResult(null);
    setTimeLeft(ROUND_SECONDS);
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
        title="Round complete!"
        message={`You sorted ${correctCount} of ${prompts.length} statements correctly.`}
        score={score}
        xp={earnedXp}
        correct={correctCount}
        total={prompts.length}
        onReplay={restart}
        challengeId={challengeId}
        challengeScoreSync={challengeScoreSync}
      />
    );
  }

  if (challengeId && (!challengeItems?.length || prompts.length !== challengeItems.length)) {
    return (
      <GameSummary
        title="Challenge unavailable"
        message="The shared statements are missing or no longer available."
        score={0}
        xp={0}
      />
    );
  }

  return (
    <GameFrame
      title="Bible or Bluff?"
      subtitle="A quick true-or-false scripture challenge."
      current={questionIndex + 1}
      total={prompts.length}
      score={score}
    >
      {!ready ? (
        <View style={styles.loading}>
          <ActivityIndicator color={COLORS.primaryDark} />
          <Text style={styles.loadingText}>Preparing your saved progress…</Text>
        </View>
      ) : prompt ? (
        <>
          <TimerBar timeLeft={timeLeft} totalTime={ROUND_SECONDS} label="Choose True or False" />
          <QuestionSlide slideKey={questionIndex} style={{ gap: SPACING.lg }}>
          <View style={styles.statementCard}>
            <Text style={styles.eyebrow}>BIBLE OR BLUFF</Text>
            <Text style={styles.statement}>{prompt.statement}</Text>
          </View>
          <View style={styles.choiceRow}>
            {([true, false] as const).map(choice => {
              const label = choice ? 'True' : 'False';
              const selected = result?.selected === choice;
              const correctAnswer = result && choice === prompt.isBiblical;
              return (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: Boolean(result) }}
                  key={label}
                  style={[
                    styles.choiceButton,
                    selected && styles.selectedChoice,
                    correctAnswer && styles.correctChoice,
                  ]}
                  disabled={Boolean(result)}
                  onPress={() => submitAnswer(choice)}
                >
                  <Text style={styles.choiceText}>{label}</Text>
                  {correctAnswer && <CheckCircle2 size={18} color={COLORS.green} />}
                  {selected && result && !result.correct && <XCircle size={18} color={COLORS.red} />}
                </TouchableOpacity>
              );
            })}
          </View>
          {result && (
            <View style={[styles.feedbackCard, result.correct ? styles.feedbackCorrect : styles.feedbackWrong]}>
              <Text style={styles.feedbackTitle}>
                {result.timedOut
                  ? `Time’s up — the answer was ${prompt.isBiblical ? 'True' : 'False'}.`
                  : result.correct
                    ? 'That’s right!'
                    : `The answer was ${prompt.isBiblical ? 'True' : 'False'}.`}
              </Text>
              <Text style={styles.explanation}>{prompt.explanation}</Text>
              <Text style={styles.references}>KJV references: {prompt.references.join(' · ')}</Text>
              {questionIndex + 1 === prompts.length && saveError && (
                <Text accessibilityRole="alert" style={styles.errorText}>{saveError}</Text>
              )}
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.nextButton}
                onPress={advance}
              >
                <Text style={styles.nextText}>
                  {questionIndex + 1 === prompts.length ? 'Finish round' : 'Next statement'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
          <Text style={styles.footnote}>Questions use direct passages and references; nuanced claims belong in “Is It Biblical?”</Text>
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
    gap: SPACING.sm,
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    ...SHADOWS.sm,
  },
  timerText: { color: COLORS.blueDark, fontSize: 18, fontWeight: '900' },
  timerUrgent: { color: COLORS.red },
  timerHint: { color: COLORS.gray, fontSize: 11, fontWeight: '700' },
  statementCard: {
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    padding: SPACING.xl,
    ...SHADOWS.md,
  },
  eyebrow: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  statement: { marginTop: SPACING.md, color: COLORS.dark, fontSize: 21, lineHeight: 30, fontWeight: '800', textAlign: 'center' },
  choiceRow: { flexDirection: 'row', gap: SPACING.md },
  choiceButton: {
    flex: 1,
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    borderColor: COLORS.border,
    borderBottomColor: COLORS.borderDark,
    borderRadius: 16,
    ...SHADOWS.sm,
  },
  selectedChoice: { borderColor: COLORS.blue, backgroundColor: COLORS.blueLight },
  correctChoice: { borderColor: COLORS.green, backgroundColor: COLORS.greenLight },
  choiceText: { color: COLORS.dark, fontSize: 16, fontWeight: '900' },
  feedbackCard: { gap: SPACING.sm, borderWidth: 1, borderRadius: 18, padding: SPACING.lg },
  feedbackCorrect: { backgroundColor: COLORS.greenLight, borderColor: '#B7E2C2' },
  feedbackWrong: { backgroundColor: COLORS.orangeLight, borderColor: '#FCD8BA' },
  feedbackTitle: { color: COLORS.dark, fontSize: 15, fontWeight: '900' },
  explanation: { color: COLORS.gray, fontSize: 12, lineHeight: 18 },
  references: { color: COLORS.blueDark, fontSize: 11, fontWeight: '800', lineHeight: 16 },
  errorText: { color: COLORS.redDark, fontSize: 12, fontWeight: '800' },
  nextButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderRadius: 13 },
  nextText: { color: COLORS.dark, fontSize: 13, fontWeight: '900' },
  footnote: { color: COLORS.gray, fontSize: 10, lineHeight: 15, textAlign: 'center' },
});
