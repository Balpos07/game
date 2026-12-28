import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
TouchableOpacity,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import { Clock3, MessageCircle, Scale } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { GameFrame, GameSummary } from '@/components/games/GameFrame';
import { QuestionSlide, TimerBar } from '@/components/ui';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import {
  DEBATE_PROMPTS,
  EXPLAIN_TOPICS,
  NO_YES_NO_PROMPTS,
  WHAT_WOULD_YOU_DO_PROMPTS,
  type DebatePrompt,
  type PerspectivePrompt,
  type TextChallengePrompt,
} from '@/data/reflection-games';
import { useGameProgress } from '@/hooks/useGameProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { CommunityGameScreen } from '@/components/games/CommunityGameScreen';
import { ServerReflectionRound } from '@/components/games/ServerReflectionRound';
import { isCommunityGameMode } from '@/data/community-games';
import type { SessionAnswer } from '@/lib/api';

type ActivityMode = 'no-yes-or-no' | 'explain-in-30' | 'what-would-you-do' | 'ten-second-debate';
type ActivityPrompt = {
  id: string;
  prompt: string;
  category: string;
  perspectives?: [string, string, string];
};
type PromptResult = { message: string; completed: boolean } | null;

const MODES: Record<ActivityMode, {
  title: string;
  subtitle: string;
  category: string;
  duration: number | null;
  summary: string;
}> = {
  'no-yes-or-no': {
    title: 'Don’t Say Yes or No',
    subtitle: 'Answer naturally without using either forbidden word.',
    category: 'fun',
    duration: 12,
    summary: 'You made it through the quick-response challenge.',
  },
  'explain-in-30': {
    title: 'Explain It in 30 Seconds',
    subtitle: 'Write a quick explanation; your ideas are not automatically graded.',
    category: 'critical-thinking',
    duration: 30,
    summary: 'You practised putting big ideas into your own words.',
  },
  'what-would-you-do': {
    title: 'What Would You Do?',
    subtitle: 'Choose a perspective and consider why someone might respond that way.',
    category: 'relationships',
    duration: null,
    summary: 'There are no right answers here—just different perspectives to consider.',
  },
  'ten-second-debate': {
    title: '10-Second Debate',
    subtitle: 'Choose a side, then make your case before the timer ends.',
    category: 'critical-thinking',
    duration: 10,
    summary: 'You shared your position; the game does not judge which side is right.',
  },
};

function chooseItems(items: ActivityPrompt[], count = 3) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

function getPrompts(mode: ActivityMode, itemIds?: string[]): ActivityPrompt[] {
  let items: ActivityPrompt[];
  if (mode === 'no-yes-or-no') {
    items = NO_YES_NO_PROMPTS.map((item: TextChallengePrompt) => ({
      id: item.id,
      prompt: item.prompt,
      category: item.category,
    }));
  } else if (mode === 'explain-in-30') {
    items = EXPLAIN_TOPICS.map((item: TextChallengePrompt) => ({
      id: item.id,
      prompt: item.prompt,
      category: item.category,
    }));
  } else if (mode === 'what-would-you-do') {
    items = WHAT_WOULD_YOU_DO_PROMPTS.map((item: PerspectivePrompt) => ({
      id: item.id,
      prompt: item.scenario,
      category: item.category,
      perspectives: item.perspectives,
    }));
  } else {
    items = DEBATE_PROMPTS.map((item: DebatePrompt) => ({
      id: item.id,
      prompt: item.statement,
      category: item.category,
    }));
  }
  if (itemIds?.length) {
    const promptsById = new Map(items.map(item => [item.id, item]));
    return itemIds.map(id => promptsById.get(id)).filter((item): item is ActivityPrompt => Boolean(item)).slice(0, 3);
  }
  return chooseItems(items);
}

function isActivityMode(mode: string): mode is ActivityMode {
  return Object.prototype.hasOwnProperty.call(MODES, mode);
}

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export default function ActivityGameScreen() {
  const params = useLocalSearchParams<{
    mode?: string | string[];
    challengeId?: string | string[];
    itemIds?: string | string[];
  }>();
  const mode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  if (isCommunityGameMode(mode)) {
    return <CommunityGameScreen
      mode={mode}
      challengeId={Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId}
      itemIds={(Array.isArray(params.itemIds) ? params.itemIds[0] : params.itemIds)?.split(',').filter(Boolean)}
    />;
  }
  // Friend challenges hand over their own prompt ids, which the screen below plays.
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  if (mode && isActivityMode(mode) && !challengeId) return <ServerReflectionRound key={mode} gameId={mode} />;
  return <LegacyActivityGameScreen />;
}

function LegacyActivityGameScreen() {
  const params = useLocalSearchParams<{
    mode?: string | string[];
    challengeId?: string | string[];
    itemIds?: string | string[];
  }>();
  const routeMode = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const challengeId = Array.isArray(params.challengeId) ? params.challengeId[0] : params.challengeId;
  const rawItemIds = Array.isArray(params.itemIds) ? params.itemIds[0] : params.itemIds;
  const challengeItems = rawItemIds ? rawItemIds.split(',').filter(Boolean) : undefined;
  const validMode = routeMode && isActivityMode(routeMode);
  const mode = validMode ? routeMode : null;
  const config = mode ? MODES[mode] : null;
  const [prompts, setPrompts] = useState<ActivityPrompt[]>(() => mode ? getPrompts(mode, challengeItems) : []);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [response, setResponse] = useState('');
  const [selectedPerspective, setSelectedPerspective] = useState<number | null>(null);
  const [selectedSide, setSelectedSide] = useState<boolean | null>(null);
  const [timerStarted, setTimerStarted] = useState(mode !== 'ten-second-debate');
  const [timeLeft, setTimeLeft] = useState(config?.duration ?? 0);
  const [result, setResult] = useState<PromptResult>(null);
  const [score, setScore] = useState(0);
  const [completedPrompts, setCompletedPrompts] = useState(0);
  const [sessionAnswers, setSessionAnswers] = useState<SessionAnswer[]>([]);
  const [finished, setFinished] = useState(false);
  const [earnedXp, setEarnedXp] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);
  const responseRef = useRef('');
  const resultRef = useRef(false);
  const timerRef = useRef(config?.duration ?? 0);
  const { playClick, playFinished } = useSoundEffects();
  const progress = useGameProgress({
    gameId: mode ?? 'unknown-game',
    title: config?.title ?? 'Game',
    category: config?.category ?? 'fun',
  });
  const prompt = prompts[questionIndex];

  useEffect(() => {
    if (mode && progress.ready) {
      void progress.beginSession({ mode: 'ranked', challengeId });
    }
  }, [challengeId, mode, progress.beginSession, progress.ready]);

  const completeTextPrompt = useCallback((timedOut = false) => {
    if (!mode || !prompt || resultRef.current) return;
    const trimmed = responseRef.current.trim();
    const words = countWords(trimmed);
    let completed = trimmed.length > 0;
    let message = timedOut
      ? 'Time is up. Your response was kept only on this device for this round.'
      : 'Response saved for this round.';
    let points = 0;

    if (mode === 'no-yes-or-no') {
      const usedForbiddenWord = /\b(?:yes|no)\b/i.test(trimmed);
      completed = words > 0 && !usedForbiddenWord;
      points = completed ? 100 : 0;
      message = !trimmed
        ? 'No answer this time. Try a quick response without the two forbidden words.'
        : usedForbiddenWord
          ? 'You used one of the forbidden words. Try answering indirectly next time.'
          : 'Nice save—you avoided both forbidden words!';
    } else if (mode === 'explain-in-30') {
      completed = words >= 5;
      points = completed ? 50 : 0;
      message = timedOut
        ? (completed ? 'Time is up—you got an explanation down. Decide for yourself whether it was clear.' : 'Time is up. Try getting a few more of your thoughts down next time.')
        : (completed ? 'You got an explanation down. Give it a quick self-check for clarity.' : 'Try writing at least five words to capture your explanation.');
    } else if (mode === 'ten-second-debate') {
      completed = selectedSide !== null && words >= 3;
      points = completed ? 50 : 0;
      message = timedOut
        ? (completed ? 'Time is up—you made your case. The game does not score which side is right.' : 'Time is up. A few more words would help make your case.')
        : (completed ? 'Your position is recorded for this round—not judged as right or wrong.' : 'Choose a side and write at least three words to make your case.');
    }

    resultRef.current = true;
    setResult({ completed, message });
    setSessionAnswers(current => [...current, {
      itemId: prompt.id,
      timeMs: config?.duration ? Math.max(0, (config.duration - timerRef.current) * 1000) : 0,
      ...(trimmed ? { text: trimmed } : {}),
      ...(mode === 'ten-second-debate' && selectedSide !== null ? { side: selectedSide ? 'for' : 'against' } : {}),
    }]);
    if (completed) {
      setScore(total => total + points);
      setCompletedPrompts(total => total + 1);
    }
    playFinished();
  }, [mode, playFinished, prompt, selectedSide]);

  useEffect(() => {
    if (
      !mode || !config?.duration || !timerStarted || result || finished || !progress.ready
    ) return undefined;
    let remaining = config.duration;
    timerRef.current = remaining;
    setTimeLeft(remaining);
    const interval = setInterval(() => {
      remaining -= 1;
      timerRef.current = remaining;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        completeTextPrompt(true);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [completeTextPrompt, config, finished, mode, progress.ready, questionIndex, result, timerStarted]);

  const finishRound = () => {
    try {
      const xp = progress.saveParticipationResult(score, challengeId, sessionAnswers);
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
    responseRef.current = '';
    resultRef.current = false;
    timerRef.current = config?.duration ?? 0;
    setResponse('');
    setSelectedPerspective(null);
    setSelectedSide(null);
    setTimerStarted(mode !== 'ten-second-debate');
    setTimeLeft(config?.duration ?? 0);
    setQuestionIndex(index => index + 1);
    setResult(null);
  };

  const restart = () => {
    playClick();
    progress.resetRecordGuard();
    const nextPrompts = mode ? getPrompts(mode, challengeItems) : [];
    setPrompts(nextPrompts);
    setQuestionIndex(0);
    responseRef.current = '';
    resultRef.current = false;
    timerRef.current = config?.duration ?? 0;
    setResponse('');
    setSelectedPerspective(null);
    setSelectedSide(null);
    setTimerStarted(mode !== 'ten-second-debate');
    setTimeLeft(config?.duration ?? 0);
    setResult(null);
    setScore(0);
    setCompletedPrompts(0);
    setSessionAnswers([]);
    setFinished(false);
    setEarnedXp(0);
    setSaveError(null);
    if (mode) void progress.beginSession({ mode: 'ranked', challengeId });
  };

  if (!mode || !config) {
    return (
      <GameSummary
        title="Game not found"
        message="That game is not available. Choose a game from the library."
        score={0}
        xp={0}
      />
    );
  }

  if (challengeId && (!challengeItems?.length || prompts.length !== challengeItems.length)) {
    return (
      <GameSummary
        title="Challenge unavailable"
        message="The shared game prompts are missing or no longer available."
        score={0}
        xp={0}
      />
    );
  }

  if (finished) {
    const summaryMessage = mode === 'no-yes-or-no'
      ? `You avoided the forbidden words in ${completedPrompts} of ${prompts.length} prompts.`
      : mode === 'explain-in-30'
        ? `You wrote a short explanation for ${completedPrompts} of ${prompts.length} prompts.`
        : mode === 'ten-second-debate'
          ? `You made a timed case for ${completedPrompts} of ${prompts.length} prompts.`
          : `${completedPrompts} of ${prompts.length} perspectives considered. ${config.summary}`;
    return (
      <GameSummary
        title="Round complete!"
        message={summaryMessage}
        score={score}
        xp={earnedXp}
        onReplay={restart}
        challengeId={challengeId}
        challengeScoreSync={progress.challengeScoreSync}
      />
    );
  }

  return (
    <GameFrame
      title={config.title}
      subtitle={config.subtitle}
      current={questionIndex + 1}
      total={prompts.length}
      score={score}
    >
      {!progress.ready ? (
        <View style={styles.loading}>
          <ActivityIndicator color={COLORS.primaryDark} />
          <Text style={styles.loadingText}>Preparing your saved progress…</Text>
        </View>
      ) : prompt ? (
        <>
          {config.duration !== null && timerStarted && (
            <TimerBar
              timeLeft={timeLeft}
              totalTime={config.duration}
              label={mode === 'explain-in-30' ? 'Think and type' : 'Make it count'}
            />
          )}
          <QuestionSlide slideKey={questionIndex} style={{ gap: SPACING.lg }}>
          <View style={styles.promptCard}>
            <Text style={styles.category}>{prompt.category}</Text>
            <Text style={styles.promptText}>{prompt.prompt}</Text>
          </View>

          {mode === 'what-would-you-do' && (
            <>
              <Text style={styles.sectionTitle}>Choose a perspective to explore</Text>
              {prompt.perspectives?.map((perspective, index) => (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedPerspective === index }}
                  key={perspective}
                  style={[styles.perspectiveOption, selectedPerspective === index && styles.optionSelected]}
                  onPress={() => setSelectedPerspective(index)}
                >
                  <View style={styles.optionLetterBadge}>
                    <Text style={styles.optionLetter}>{String.fromCharCode(65 + index)}</Text>
                  </View>
                  <Text style={styles.optionText}>{perspective}</Text>
                </TouchableOpacity>
              ))}
              <View style={styles.noRightAnswer}>
                <Scale size={17} color={COLORS.purple} />
                <Text style={styles.noRightAnswerText}>There is no single correct choice. Different situations may call for different responses.</Text>
              </View>
              {selectedPerspective !== null && (
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.submitButton}
                  onPress={() => {
                    if (resultRef.current || selectedPerspective === null) return;
                    resultRef.current = true;
                    setResult({ completed: true, message: 'Perspective considered.' });
                    setSessionAnswers(current => [...current, {
                      itemId: prompt.id,
                      timeMs: 0,
                      perspectiveIndex: selectedPerspective,
                    }]);
                    setCompletedPrompts(total => total + 1);
                    setScore(total => total + 50);
                    playFinished();
                  }}
                >
                  <Text style={styles.submitText}>Consider this perspective</Text>
                </TouchableOpacity>
              )}
            </>
          )}

          {mode === 'ten-second-debate' && !result && (
            <>
              <View style={styles.sideRow}>
                {([true, false] as const).map((agree) => (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedSide === agree, disabled: selectedSide !== null }}
                    key={String(agree)}
                    style={[styles.sideButton, selectedSide === agree && styles.optionSelected]}
                    disabled={selectedSide !== null}
                    onPress={() => {
                      setSelectedSide(agree);
                      setTimerStarted(true);
                    }}
                  >
                    <Text style={styles.sideText}>{agree ? 'Agree' : 'Disagree'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {selectedSide !== null && (
                <Text style={styles.sideLabel}>Your position: {selectedSide ? 'Agree' : 'Disagree'}</Text>
              )}
            </>
          )}

          {(mode === 'no-yes-or-no' || mode === 'explain-in-30' || mode === 'ten-second-debate') && !result && (
            <View style={styles.responseForm}>
              <View style={styles.inputHeading}>
                <MessageCircle size={16} color={COLORS.blueDark} />
                <Text style={styles.inputHeadingTitle}>
                  {mode === 'no-yes-or-no' ? 'Type your answer' : mode === 'explain-in-30' ? 'Type your explanation' : 'Type your argument'}
                </Text>
              </View>
              <TextInput
                accessibilityLabel="Your response"
                style={styles.responseInput}
                value={response}
                onChangeText={value => {
                  responseRef.current = value;
                  setResponse(value);
                }}
                placeholder={mode === 'no-yes-or-no' ? 'Answer without those two words…' : 'Write a few words…'}
                placeholderTextColor={COLORS.grayLight}
                multiline
                textAlignVertical="top"
                maxLength={500}
                autoCorrect
                editable={mode !== 'ten-second-debate' || selectedSide !== null}
                accessibilityHint={mode === 'no-yes-or-no' ? 'The standalone words yes and no are not allowed.' : undefined}
              />
              <Text style={styles.privacyNote}>Your typed response stays on this device and is not included in your saved game history.</Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.submitButton, mode === 'ten-second-debate' && selectedSide === null && styles.disabledButton]}
                disabled={mode === 'ten-second-debate' && selectedSide === null}
                onPress={() => completeTextPrompt()}
              >
                <Text style={styles.submitText}>Submit response</Text>
              </TouchableOpacity>
            </View>
          )}

          {result && (
            <View style={[styles.feedback, result.completed ? styles.feedbackComplete : styles.feedbackMissed]}>
              <Text style={styles.feedbackTitle}>
                {mode === 'what-would-you-do'
                  ? 'Perspective considered'
                  : result.completed
                    ? 'Challenge complete'
                    : 'Try another approach next time'}
              </Text>
              <Text style={styles.feedbackText}>{result.message}</Text>
              {questionIndex + 1 === prompts.length && saveError && (
                <Text accessibilityRole="alert" style={styles.errorText}>{saveError}</Text>
              )}
              <TouchableOpacity accessibilityRole="button" style={styles.nextButton} onPress={advance}>
                <Text style={styles.nextText}>{questionIndex + 1 === prompts.length ? 'Finish round' : 'Next prompt'}</Text>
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
  promptCard: {
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    padding: SPACING.xl,
    ...SHADOWS.md,
  },
  category: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase' },
  promptText: { color: COLORS.dark, fontSize: 19, lineHeight: 28, fontWeight: '800', textAlign: 'center' },
  sectionTitle: { color: COLORS.dark, fontSize: 14, fontWeight: '700' },
  inputHeadingTitle: { flex: 1, color: COLORS.dark, fontSize: 14, fontWeight: '700' },
  perspectiveOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
    ...SHADOWS.sm,
  },
  optionSelected: { backgroundColor: COLORS.blueLight, borderColor: COLORS.blue },
  optionLetterBadge: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.blueLight },
  optionLetter: { color: COLORS.blueDark, fontSize: 12, fontWeight: '700' },
  optionText: { flex: 1, color: COLORS.dark, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  noRightAnswer: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm, backgroundColor: COLORS.purpleLight, borderRadius: 14, padding: SPACING.md },
  noRightAnswerText: { flex: 1, color: COLORS.dark, fontSize: 11, lineHeight: 16 },
  sideRow: { flexDirection: 'row', gap: SPACING.md },
  sideButton: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 14 },
  sideText: { color: COLORS.dark, fontSize: 14, fontWeight: '900' },
  sideLabel: { color: COLORS.blueDark, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  responseForm: { gap: SPACING.sm },
  inputHeading: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  responseInput: {
    minHeight: 110,
    maxHeight: 180,
    color: COLORS.dark,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 15,
    padding: SPACING.md,
    fontSize: 14,
    lineHeight: 20,
  },
  privacyNote: { color: COLORS.gray, fontSize: 10, lineHeight: 15 },
  submitButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primary, borderRadius: 14 },
  disabledButton: { opacity: 0.45 },
  submitText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  feedback: { gap: SPACING.sm, borderWidth: 1, borderRadius: 18, padding: SPACING.lg },
  feedbackComplete: { backgroundColor: COLORS.greenLight, borderColor: '#B7E2C2' },
  feedbackMissed: { backgroundColor: COLORS.orangeLight, borderColor: '#FCD8BA' },
  feedbackTitle: { color: COLORS.dark, fontSize: 14, fontWeight: '900' },
  feedbackText: { color: COLORS.gray, fontSize: 12, lineHeight: 18 },
  errorText: { color: COLORS.redDark, fontSize: 12, fontWeight: '800' },
  nextButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderRadius: 13 },
  nextText: { color: COLORS.dark, fontSize: 13, fontWeight: '900' },
});
