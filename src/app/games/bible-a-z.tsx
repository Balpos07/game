import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
TouchableOpacity,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import { CheckCircle2, Clock3, Lightbulb } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { GameFrame, GameSummary } from '@/components/games/GameFrame';
import { GameButton, QuestionSlide, TimerBar } from '@/components/ui';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { BIBLE_LETTER_PROMPTS, type BibleLetterPrompt } from '@/data/bible-az';
import { useGameProgress } from '@/hooks/useGameProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import type { SessionAnswer } from '@/lib/api';
import type { RoundAnswer } from '@/lib/playerProgress';

const ROUND_SIZE = 8;
const ROUND_SECONDS = 15;

type AnswerResult = { answer: string; correct: boolean; timedOut: boolean } | null;

function chooseLetters(itemIds?: string[]) {
  if (itemIds?.length) {
    const promptsByLetter = new Map(BIBLE_LETTER_PROMPTS.map(item => [item.letter, item]));
    return itemIds
      .map(id => promptsByLetter.get(id))
      .filter((item): item is BibleLetterPrompt => Boolean(item))
      .slice(0, ROUND_SIZE);
  }
  const shuffled = [...BIBLE_LETTER_PROMPTS];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, Math.min(ROUND_SIZE, shuffled.length));
}

function normalizeAnswer(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ');
}

export default function BibleAZScreen() {
  const params = useLocalSearchParams<{ challengeId?: string | string[]; itemIds?: string | string[] }>();
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  const rawItemIds = Array.isArray(params.itemIds) ? params.itemIds[0] : params.itemIds;
  const challengeItems = rawItemIds ? rawItemIds.split(',').filter(Boolean) : undefined;
  const [prompts, setPrompts] = useState(() => chooseLetters(challengeItems));
  const [questionIndex, setQuestionIndex] = useState(0);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<AnswerResult>(null);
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
  const answerRef = useRef<AnswerResult>(null);
  const inputRef = useRef('');
  const timeLeftRef = useRef(ROUND_SECONDS);
  const { playClick, playCorrect, playWrong } = useSoundEffects();
  const { ready, challengeScoreSync, beginSession, saveScoredResult, resetRecordGuard } = useGameProgress({
    gameId: 'bible-a-z',
    title: 'Bible A–Z Challenge',
    category: 'bible',
  });

  useEffect(() => {
    if (ready) void beginSession({ mode: 'ranked', challengeId });
  }, [beginSession, challengeId, ready]);
  const prompt = prompts[questionIndex];

  const submitAnswer = useCallback((timedOut = false) => {
    const currentPrompt: BibleLetterPrompt | undefined = prompts[questionIndex];
    if (!currentPrompt || answerRef.current) return;
    const answer = inputRef.current.trim();
    const normalized = normalizeAnswer(answer);
    const correct = !timedOut && currentPrompt.acceptedAnswers.includes(normalized);
    const nextResult = { answer, correct, timedOut };
    answerRef.current = nextResult;
    setResult(nextResult);

    if (correct) {
      playCorrect();
      setScore(total => total + 100 + timeLeftRef.current * 5);
      setCorrectCount(total => total + 1);
      const nextStreak = currentStreak + 1;
      setCurrentStreak(nextStreak);
      setBestStreak(best => Math.max(best, nextStreak));
    } else {
      playWrong();
      setCurrentStreak(0);
    }

    setAnswers(current => [...current, { questionId: currentPrompt.letter, isCorrect: correct }]);
    setSessionAnswers(current => [...current, {
      itemId: currentPrompt.letter,
      timeMs: Math.max(0, (ROUND_SECONDS - timeLeftRef.current) * 1000),
      ...(answer ? { text: answer } : {}),
    }]);
  }, [currentStreak, playCorrect, playWrong, prompts, questionIndex]);

  useEffect(() => {
    if (!prompt || result || finished || !ready) return undefined;
    let remaining = ROUND_SECONDS;
    timeLeftRef.current = remaining;
    setTimeLeft(remaining);
    const interval = setInterval(() => {
      remaining -= 1;
      timeLeftRef.current = remaining;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        submitAnswer(true);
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
    inputRef.current = '';
    setInput('');
    setQuestionIndex(index => index + 1);
    setResult(null);
    setTimeLeft(ROUND_SECONDS);
    timeLeftRef.current = ROUND_SECONDS;
  };

  const restart = () => {
    playClick();
    resetRecordGuard();
    setPrompts(chooseLetters(challengeItems));
    setQuestionIndex(0);
    inputRef.current = '';
    setInput('');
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
        title="Alphabet unlocked!"
        message={`You named ${correctCount} of ${prompts.length} Bible answers correctly.`}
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
        message="The shared letter clues are missing or no longer available."
        score={0}
        xp={0}
      />
    );
  }

  return (
    <GameFrame
      title="Bible A–Z Challenge"
      subtitle="Name a biblical person, place or idea from the clue."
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
          <TimerBar timeLeft={timeLeft} totalTime={ROUND_SECONDS} label="Answer before time runs out" />
          <QuestionSlide slideKey={questionIndex} style={{ gap: SPACING.lg }}>
          <View style={styles.letterCard}>
            <Text style={styles.letterEyebrow}>YOUR LETTER</Text>
            <Text style={styles.letter}>{prompt.letter}</Text>
            <View style={styles.clueRow}>
              <Lightbulb size={17} color={COLORS.primaryDark} />
              <Text style={styles.clue}>{prompt.clue}</Text>
            </View>
          </View>
          {!result ? (
            <View style={styles.answerForm}>
              <TextInput
                accessibilityLabel={`Answer beginning with ${prompt.letter}`}
                style={styles.input}
                value={input}
                onChangeText={value => {
                  inputRef.current = value;
                  setInput(value);
                }}
                placeholder={`A Bible answer beginning with ${prompt.letter}…`}
                placeholderTextColor={COLORS.grayLight}
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={60}
                returnKeyType="done"
                onSubmitEditing={() => submitAnswer()}
              />
              <GameButton
                label="Lock in answer"
                variant="primary"
                compact
                haptic={false}
                onPress={() => submitAnswer()}
              />
            </View>
          ) : (
            <View style={[styles.feedback, result.correct ? styles.feedbackCorrect : styles.feedbackWrong]}>
              <View style={styles.feedbackTitleRow}>
                {result.correct && <CheckCircle2 size={18} color={COLORS.green} />}
                <Text style={styles.feedbackTitle}>
                  {result.timedOut
                    ? `Time’s up — the answer was ${prompt.answer}.`
                    : result.correct
                      ? 'Correct!'
                      : `The answer was ${prompt.answer}.`}
                </Text>
              </View>
              {result.answer.length > 0 && (
                <Text style={styles.answerShown}>Your answer: {result.answer}</Text>
              )}
              <Text style={styles.reference}>KJV reference: {prompt.reference}</Text>
              {prompt.context && <Text style={styles.context}>{prompt.context}</Text>}
              {questionIndex + 1 === prompts.length && saveError && (
                <Text accessibilityRole="alert" style={styles.errorText}>{saveError}</Text>
              )}
              <TouchableOpacity accessibilityRole="button" style={styles.nextButton} onPress={advance}>
                <Text style={styles.nextText}>{questionIndex + 1 === prompts.length ? 'Finish round' : 'Next letter'}</Text>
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
  timerHint: { color: COLORS.gray, fontSize: 11, fontWeight: '700' },
  letterCard: {
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    padding: SPACING.xxl,
    ...SHADOWS.md,
  },
  letterEyebrow: { color: COLORS.gray, fontSize: 10, fontWeight: '700', letterSpacing: 1.1 },
  letter: { color: COLORS.primaryDark, fontSize: 56, fontWeight: '700', lineHeight: 64 },
  clueRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm },
  clue: { flex: 1, color: COLORS.dark, fontSize: 16, lineHeight: 24, fontWeight: '700', textAlign: 'center' },
  answerForm: { gap: SPACING.sm },
  input: {
    minHeight: 52,
    color: COLORS.dark,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
  },
  submitButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primary, borderRadius: 14 },
  submitText: { color: COLORS.white, fontSize: 14, fontWeight: '900' },
  feedback: { gap: SPACING.sm, borderWidth: 1, borderRadius: 18, padding: SPACING.lg },
  feedbackCorrect: { backgroundColor: COLORS.greenLight, borderColor: '#B7E2C2' },
  feedbackWrong: { backgroundColor: COLORS.orangeLight, borderColor: '#FCD8BA' },
  feedbackTitleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  feedbackTitle: { flex: 1, color: COLORS.dark, fontSize: 14, fontWeight: '900' },
  answerShown: { color: COLORS.gray, fontSize: 12 },
  reference: { color: COLORS.blueDark, fontSize: 11, fontWeight: '900' },
  context: { color: COLORS.gray, fontSize: 11, lineHeight: 17 },
  errorText: { color: COLORS.redDark, fontSize: 12, fontWeight: '800' },
  nextButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderRadius: 13 },
  nextText: { color: COLORS.dark, fontSize: 13, fontWeight: '900' },
});
