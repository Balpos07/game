import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CheckCircle2, Clock3, HelpCircle, Send } from 'lucide-react-native';
import { Text, TextInput } from '@/components/AppText';
import { GameFrame, GameSummary } from '@/components/games/GameFrame';
import { GameButton, QuestionSlide, TimerBar } from '@/components/ui';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { useGameProgress } from '@/hooks/useGameProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import {
  COMMUNITY_GAME_CONFIG,
  chooseCommunityPrompts,
  type CommunityGameMode,
  type CommunityPrompt,
} from '@/data/community-games';
import type { SessionAnswer } from '@/lib/api';
import type { RoundAnswer } from '@/lib/playerProgress';

type Result = { correct: boolean; message: string } | null;

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
}

export function CommunityGameScreen({
  mode,
  challengeId,
  itemIds,
}: {
  mode: CommunityGameMode;
  challengeId?: string;
  itemIds?: string[];
}) {
  const config = COMMUNITY_GAME_CONFIG[mode];
  const [prompts, setPrompts] = useState(() => chooseCommunityPrompts(mode, itemIds));
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<Result>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answers, setAnswers] = useState<RoundAnswer[]>([]);
  const [sessionAnswers, setSessionAnswers] = useState<SessionAnswer[]>([]);
  const [finished, setFinished] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const [timeLeft, setTimeLeft] = useState(config.duration ?? 0);
  const resultLocked = useRef(false);
  const timeLeftRef = useRef(config.duration ?? 0);
  const { playClick, playCorrect, playWrong } = useSoundEffects();
  const progress = useGameProgress({ gameId: mode, title: config.title, category: config.category });
  const prompt = prompts[index];

  useEffect(() => {
    if (progress.ready) void progress.beginSession({ mode: 'ranked', challengeId });
  }, [challengeId, progress.beginSession, progress.ready]);

  const resolve = useCallback((correct: boolean, message: string) => {
    if (!prompt || resultLocked.current) return;
    resultLocked.current = true;
    if (correct) {
      playCorrect();
      setScore(current => current + (config.interaction === 'choice-of-two' || config.interaction === 'opinion' || config.interaction === 'text' ? 50 : 100 + Math.max(0, timeLeftRef.current) * 3));
      setCorrectCount(current => current + 1);
    } else {
      playWrong();
    }
    setAnswers(current => [...current, { questionId: prompt.id, isCorrect: correct }]);
    setSessionAnswers(current => [...current, {
      itemId: prompt.id,
      timeMs: config.duration ? Math.max(0, (config.duration - timeLeftRef.current) * 1000) : 0,
      ...(answer.trim() ? { text: answer.trim() } : {}),
    }]);
    setResult({ correct, message });
  }, [config.interaction, playCorrect, playWrong, prompt]);

  const submitText = useCallback((timedOut = false) => {
    if (!prompt || resultLocked.current) return;
    const normalized = normalize(answer);
    if (config.interaction === 'word') {
      const correct = Boolean(normalized && prompt.acceptedAnswers?.some(value => normalize(value) === normalized));
      resolve(correct, correct ? 'You got it!' : timedOut ? 'Time is up. Try the next clue.' : 'Not quite—try another word on the next clue.');
      return;
    }
    const complete = normalized.split(' ').filter(Boolean).length >= 5;
    resolve(complete, complete ? 'Challenge completed—nice thinking.' : timedOut ? 'Time is up. Give the next challenge a few more words.' : 'Write at least five words to complete this challenge.');
  }, [answer, config.interaction, prompt, resolve]);

  useEffect(() => {
    if (!config.duration || !progress.ready || result || finished || !prompt) return undefined;
    let remaining = config.duration;
    timeLeftRef.current = remaining;
    setTimeLeft(remaining);
    const timer = setInterval(() => {
      remaining -= 1;
      timeLeftRef.current = Math.max(0, remaining);
      setTimeLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        clearInterval(timer);
        if (config.interaction === 'word' || config.interaction === 'text') submitText(true);
        else resolve(false, 'Time is up. Keep the pace on the next prompt.');
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [config.duration, config.interaction, finished, progress.ready, prompt, resolve, result, submitText]);

  const advance = () => {
    playClick();
    if (index + 1 >= prompts.length) {
      const xp = progress.saveScoredResult({ score, correctAnswers: correctCount, totalQuestions: prompts.length, bestStreak: 0, answers, challengeId, sessionAnswers });
      setEarnedXp(xp);
      setFinished(true);
      return;
    }
    resultLocked.current = false;
    setAnswer('');
    setResult(null);
    setIndex(current => current + 1);
  };
  const restart = () => {
    playClick();
    progress.resetRecordGuard();
    resultLocked.current = false;
    setPrompts(chooseCommunityPrompts(mode, itemIds));
    setIndex(0);
    setAnswer('');
    setResult(null);
    setScore(0);
    setCorrectCount(0);
    setAnswers([]);
    setSessionAnswers([]);
    setFinished(false);
    setEarnedXp(0);
    timeLeftRef.current = config.duration ?? 0;
    setTimeLeft(config.duration ?? 0);
    void progress.beginSession({ mode: 'ranked', challengeId });
  };

  if (challengeId && (!itemIds?.length || prompts.length !== itemIds.length)) {
    return <GameSummary title="Challenge unavailable" message="The shared prompts are missing or no longer available." score={0} xp={0} />;
  }
  if (finished) {
    return <GameSummary title="Round complete!" message={`You finished ${correctCount} of ${prompts.length} ${config.completionLabel}.`} score={score} xp={earnedXp} correct={correctCount} total={prompts.length} onReplay={restart} challengeId={challengeId} challengeScoreSync={progress.challengeScoreSync} />;
  }
  if (!progress.ready) {
    return <GameFrame title={config.title} subtitle={config.subtitle} current={1} total={Math.max(1, prompts.length)} score={0}><View style={styles.loading}><ActivityIndicator color={COLORS.primaryDark} /><Text style={styles.loadingText}>Preparing your game…</Text></View></GameFrame>;
  }
  if (!prompt) return <GameSummary title="No prompts yet" message="Add prompts for this game before playing." score={0} xp={0} />;

  const choice = (selected: number) => resolve(selected === prompt.correctOptionIndex, selected === prompt.correctOptionIndex ? 'Correct!' : `The answer was ${prompt.options?.[prompt.correctOptionIndex ?? 0] ?? 'not available'}.`);
  return (
    <GameFrame title={config.title} subtitle={config.subtitle} current={index + 1} total={prompts.length} score={score}>
      {config.duration && !result && <TimerBar timeLeft={timeLeft} totalTime={config.duration} />}
      <QuestionSlide slideKey={index} style={{ gap: SPACING.lg }}>
      <View style={styles.promptCard}><Text style={styles.category}>{prompt.category}</Text><Text style={styles.prompt}>{prompt.prompt}</Text></View>
      {!result && config.interaction === 'choice' && prompt.options?.map((option, optionIndex) => <TouchableOpacity key={option} accessibilityRole="button" activeOpacity={0.8} style={styles.option} onPress={() => choice(optionIndex)}><View style={styles.optionLetterBadge}><Text style={styles.optionLetter}>{String.fromCharCode(65 + optionIndex)}</Text></View><Text style={styles.optionText}>{option}</Text></TouchableOpacity>)}
      {!result && config.interaction === 'binary' && <View style={styles.binaryRow}><TouchableOpacity style={styles.binaryButton} onPress={() => resolve(prompt.isFact === true, prompt.isFact ? 'Fact!' : 'That one is fiction.')}><Text style={styles.binaryText}>Fact</Text></TouchableOpacity><TouchableOpacity style={styles.binaryButton} onPress={() => resolve(prompt.isFact === false, prompt.isFact ? 'That one is a fact.' : 'Fiction!')}><Text style={styles.binaryText}>Fiction</Text></TouchableOpacity></View>}
      {!result && config.interaction === 'choice-of-two' && <View style={styles.stack}>{prompt.choices?.map(option => <TouchableOpacity key={option} style={styles.option} onPress={() => resolve(true, `You chose: ${option}`)}><Text style={styles.optionText}>{option}</Text></TouchableOpacity>)}</View>}
      {!result && config.interaction === 'opinion' && <View style={styles.binaryRow}><TouchableOpacity style={styles.binaryButton} onPress={() => resolve(true, 'Take recorded: Agree.')}><Text style={styles.binaryText}>Agree</Text></TouchableOpacity><TouchableOpacity style={styles.binaryButton} onPress={() => resolve(true, 'Take recorded: Disagree.')}><Text style={styles.binaryText}>Disagree</Text></TouchableOpacity></View>}
      {!result && (config.interaction === 'word' || config.interaction === 'text') && <View style={styles.responseArea}><TextInput accessibilityLabel="Your response" value={answer} onChangeText={setAnswer} style={styles.input} placeholder={config.interaction === 'word' ? 'Type your guess' : 'Write your response'} placeholderTextColor={COLORS.grayLight} multiline textAlignVertical="top" maxLength={400} /><GameButton label={config.interaction === 'word' ? 'Check guess' : 'Complete challenge'} variant="primary" compact haptic={false} leftIcon={<Send size={16} color={COLORS.white} />} onPress={() => submitText()} /></View>}
      {result && <View style={[styles.feedback, result.correct ? styles.feedbackGood : styles.feedbackMissed]}><View style={styles.feedbackHeading}>{result.correct ? <CheckCircle2 size={18} color={COLORS.greenDark} /> : <HelpCircle size={18} color={COLORS.orange} />}<Text style={styles.feedbackTitle}>{result.correct ? 'Nice one' : 'Keep going'}</Text></View><Text style={styles.feedbackText}>{result.message}</Text><TouchableOpacity style={styles.nextButton} onPress={advance}><Text style={styles.nextText}>{index + 1 === prompts.length ? 'Finish round' : 'Next prompt'}</Text></TouchableOpacity></View>}
      </QuestionSlide>
    </GameFrame>
  );
}

const styles = StyleSheet.create({
  loading: { minHeight: 170, alignItems: 'center', justifyContent: 'center', gap: SPACING.sm }, loadingText: { color: COLORS.gray, fontSize: 12 },
  timer: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: SPACING.sm, backgroundColor: COLORS.surface, borderRadius: 14, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, ...SHADOWS.sm }, timerText: { color: COLORS.blueDark, fontSize: 17, fontWeight: '900' }, timerUrgent: { color: COLORS.red },
  promptCard: { alignItems: 'center', gap: SPACING.sm, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 22, padding: SPACING.xl, ...SHADOWS.md }, category: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '900', letterSpacing: .8, textTransform: 'uppercase' }, prompt: { color: COLORS.dark, fontSize: 19, lineHeight: 28, fontWeight: '900', textAlign: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, backgroundColor: COLORS.surface, borderWidth: 1.5, borderBottomWidth: 4, borderColor: COLORS.border, borderBottomColor: COLORS.borderDark, borderRadius: 16, padding: 14, minHeight: 60, ...SHADOWS.sm },
  optionLetterBadge: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.blueLight },
  optionLetter: { color: COLORS.blueDark, fontSize: 12, fontWeight: '700' },
  optionText: { flex: 1, color: COLORS.dark, fontSize: 14, lineHeight: 20, fontWeight: '600' }, stack: { gap: SPACING.sm },
  binaryRow: { flexDirection: 'row', gap: SPACING.md }, binaryButton: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderWidth: 1.5, borderBottomWidth: 4, borderColor: COLORS.border, borderBottomColor: COLORS.borderDark, borderRadius: 16, ...SHADOWS.sm }, binaryText: { color: COLORS.dark, fontSize: 15, fontWeight: '700' },
  responseArea: { gap: SPACING.sm }, input: { minHeight: 105, color: COLORS.dark, backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 15, padding: SPACING.md, fontSize: 14, lineHeight: 20 }, submit: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: COLORS.primary, borderRadius: 14 }, submitText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  feedback: { gap: SPACING.sm, borderWidth: 1, borderRadius: 18, padding: SPACING.lg }, feedbackGood: { backgroundColor: COLORS.greenLight, borderColor: '#B7E2C2' }, feedbackMissed: { backgroundColor: COLORS.orangeLight, borderColor: '#FCD8BA' }, feedbackHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 }, feedbackTitle: { color: COLORS.dark, fontSize: 14, fontWeight: '900' }, feedbackText: { color: COLORS.gray, fontSize: 12, lineHeight: 18 }, nextButton: { minHeight: 45, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderRadius: 13 }, nextText: { color: COLORS.dark, fontSize: 13, fontWeight: '900' },
});
