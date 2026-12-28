import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import { GameFrame, GameSummary } from '@/components/games/GameFrame';
import { QuestionSlide, TimerBar } from '@/components/ui';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { useServerRound } from '@/hooks/useServerRound';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import type { SubmitSessionResult } from '@/lib/api';
import {
  calculateParticipationRewards,
  getLocalDateKey,
  getPreviousLocalDateKey,
  recordGameResult,
} from '@/lib/playerProgress';

export type ReflectionGameId = 'no-yes-or-no' | 'explain-in-30' | 'what-would-you-do' | 'ten-second-debate';

const GAMES: Record<ReflectionGameId, {
  title: string;
  subtitle: string;
  category: string;
  /** False where the player isn't raced. The server's limit still applies. */
  timed: boolean;
  inputTitle: string;
  placeholder: string;
}> = {
  'no-yes-or-no': {
    title: 'Don’t Say Yes or No',
    subtitle: 'Answer naturally without using either forbidden word.',
    category: 'fun',
    timed: true,
    inputTitle: 'Type your answer',
    placeholder: 'Answer without those two words…',
  },
  'explain-in-30': {
    title: 'Explain It in 30 Seconds',
    subtitle: 'Write a quick explanation in your own words.',
    category: 'critical-thinking',
    timed: true,
    inputTitle: 'Type your explanation',
    placeholder: 'At least five words…',
  },
  'what-would-you-do': {
    title: 'What Would You Do?',
    subtitle: 'Choose a perspective, and say why if you like.',
    category: 'relationships',
    timed: false,
    inputTitle: 'Why? (optional)',
    placeholder: 'A reason or an example…',
  },
  'ten-second-debate': {
    title: '10-Second Debate',
    subtitle: 'Choose a side, then make your case before the timer ends.',
    category: 'critical-thinking',
    timed: true,
    inputTitle: 'Type your argument',
    placeholder: 'At least three words…',
  },
};

const GATE_MESSAGES: Record<string, string> = {
  NO_ANSWER: 'No answer this time.',
  FORBIDDEN_WORD: 'You used “yes” or “no”.',
  TOO_SHORT: 'That was too short to score.',
  NO_SIDE: 'No side was chosen.',
  NO_PERSPECTIVE: 'No perspective was chosen.',
  COPIED_PROMPT: 'That mostly repeated the prompt.',
  TIMED_OUT: 'That came in after time ran out.',
};

const CRITERIA = [
  ['relevance', 'Relevance'],
  ['clarity', 'Clarity'],
  ['depth', 'Depth'],
  ['originality', 'Originality'],
] as const;

const SIDES = { for: 'Agree', against: 'Disagree' } as const;

export function ServerReflectionRound({ gameId }: { gameId: ReflectionGameId }) {
  const config = GAMES[gameId];
  const debate = gameId === 'ten-second-debate';
  const perspectiveGame = gameId === 'what-would-you-do';
  const { playClick } = useSoundEffects();

  const { phase, session, result, error, canResend, answersRef, start, send } = useServerRound(gameId, (graded, current, now) => {
    // There is no right answer to get, so these rounds stay out of accuracy figures.
    const rewards = calculateParticipationRewards(current, {
      today: getLocalDateKey(now),
      previousDay: getPreviousLocalDateKey(now),
      xpEarned: graded.progress.xpEarned,
    });
    return recordGameResult(rewards.progress, {
      gameId,
      title: config.title,
      category: config.category,
      score: graded.score,
      correctAnswers: 0,
      totalQuestions: 0,
      xpEarned: graded.progress.xpEarned,
    });
  });

  const [index, setIndex] = useState(0);
  const [text, setText] = useState('');
  const [side, setSide] = useState<'for' | 'against' | null>(null);
  const [perspective, setPerspective] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  // Refs as well, so the timer reads what is on screen when it runs out.
  const textRef = useRef('');
  const sideRef = useRef<'for' | 'against' | null>(null);
  const perspectiveRef = useRef<number | null>(null);
  const lockedRef = useRef(false);
  const startedAtRef = useRef(0);

  const item = session?.items[index];
  /** The debate clock waits for a side; the others start with the prompt. */
  const running = phase === 'playing' && !locked && (!debate || side !== null);

  const clearPrompt = () => {
    textRef.current = '';
    sideRef.current = null;
    perspectiveRef.current = null;
    lockedRef.current = false;
    setText('');
    setSide(null);
    setPerspective(null);
    setLocked(false);
  };

  const lock = useCallback(() => {
    if (lockedRef.current || !item) return;
    lockedRef.current = true;
    const written = textRef.current.trim();
    answersRef.current.push({
      itemId: item.id,
      timeMs: Math.min(item.timeLimitSec * 1000, Math.max(0, Date.now() - startedAtRef.current)),
      ...(written ? { text: written } : {}),
      ...(sideRef.current ? { side: sideRef.current } : {}),
      ...(perspectiveRef.current !== null ? { perspectiveIndex: perspectiveRef.current } : {}),
    });
    setLocked(true);
  }, [answersRef, item]);

  useEffect(() => {
    if (!running || !item) return undefined;
    startedAtRef.current = Date.now();
    setTimeLeft(item.timeLimitSec);
    if (!config.timed) return undefined;
    const interval = setInterval(() => {
      const left = Math.max(0, Math.ceil(item.timeLimitSec - (Date.now() - startedAtRef.current) / 1000));
      setTimeLeft(left);
      if (left === 0) {
        clearInterval(interval);
        lock();
      }
    }, 250);
    return () => clearInterval(interval);
  }, [running, item, config.timed, lock]);

  const advance = () => {
    if (!session) return;
    playClick();
    if (index + 1 >= session.items.length) {
      void send();
      return;
    }
    clearPrompt();
    setIndex(index + 1);
  };

  const replay = () => {
    playClick();
    clearPrompt();
    setIndex(0);
    void start();
  };

  if (phase === 'done' && result && session) {
    const graded = new Map(result.items.map(entry => [entry.itemId, entry]));
    return (
      <GameSummary
        title="Round complete!"
        message={`${result.correctAnswers} of ${result.totalItems} answers were scored.`}
        score={result.score}
        xp={result.progress.xpEarned}
        onReplay={replay}
      >
        <View style={styles.review}>
          <Text style={styles.reviewTitle}>Your answers</Text>
          {result.correctAnswers > 0 && (
            <Text style={styles.note}>
              {result.gradingMethod === 'ai' ? 'Scored by AI.' : 'Scored by the automatic rubric.'} Each answer is worth up to 40 points.
            </Text>
          )}
          {session.items.map((served, position) => {
            const entry = graded.get(served.id);
            if (!entry) return null;
            return (
              <ReviewCard
                key={served.id}
                number={position + 1}
                served={served}
                entry={entry}
                answer={answersRef.current.find(answer => answer.itemId === served.id)}
              />
            );
          })}
        </View>
      </GameSummary>
    );
  }

  const total = session?.items.length ?? 1;
  const isLast = index + 1 === total;
  const canSubmit = perspectiveGame ? perspective !== null : !debate || side !== null;
  return (
    <GameFrame title={config.title} subtitle={config.subtitle} current={index + 1} total={total}>
      {phase === 'loading' || phase === 'marking' ? (
        <View style={styles.status}>
          <ActivityIndicator color={COLORS.primaryDark} />
          <Text style={styles.statusText}>{phase === 'loading' ? 'Starting your round…' : 'Marking your answers…'}</Text>
          {phase === 'loading' && <Text style={styles.statusText}>The first round of the day can take up to a minute.</Text>}
        </View>
      ) : phase === 'error' ? (
        <View style={styles.status}>
          <Text accessibilityRole="alert" style={styles.statusText}>{error}</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={canResend ? () => void send() : replay}>
            <Text style={styles.buttonText}>{canResend ? 'Send Again' : session ? 'Play Again' : 'Try Again'}</Text>
          </TouchableOpacity>
        </View>
      ) : item ? (
        <>
          {config.timed && (!debate || side !== null) && (
            <TimerBar timeLeft={timeLeft} totalTime={item.timeLimitSec} label="Answers are scored at the end" />
          )}
          <QuestionSlide slideKey={index} style={styles.slide}>
            <View style={styles.promptCard}>
              {item.category ? <Text style={styles.category}>{item.category}</Text> : null}
              <Text style={styles.prompt}>{item.prompt}</Text>
            </View>

            {(item.perspectives ?? []).map((option, position) => (
              <TouchableOpacity
                key={`${item.id}-${position}`}
                accessibilityRole="button"
                accessibilityState={{ selected: perspective === position, disabled: locked }}
                style={[styles.option, perspective === position && styles.optionPicked]}
                disabled={locked}
                onPress={() => {
                  playClick();
                  perspectiveRef.current = position;
                  setPerspective(position);
                }}
              >
                <Text style={styles.optionText}>{option}</Text>
              </TouchableOpacity>
            ))}

            {debate && (
              <View style={styles.sideRow}>
                {(['for', 'against'] as const).map(value => (
                  <TouchableOpacity
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: side === value, disabled: side !== null }}
                    style={[styles.option, styles.sideButton, side === value && styles.optionPicked]}
                    disabled={side !== null}
                    onPress={() => {
                      playClick();
                      sideRef.current = value;
                      setSide(value);
                    }}
                  >
                    <Text style={styles.optionText}>{SIDES[value]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {locked ? (
              <View style={styles.lockedCard}>
                <Text style={styles.lockedTitle}>🔒 Answer locked in</Text>
                {text.trim() ? <Text style={styles.reviewLine}>{text.trim()}</Text> : null}
                <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={advance}>
                  <Text style={styles.buttonText}>{isLast ? 'See results' : 'Next'}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.form}>
                <Text style={styles.inputTitle}>{config.inputTitle}</Text>
                <TextInput
                  accessibilityLabel="Your response"
                  style={styles.input}
                  value={text}
                  onChangeText={value => {
                    textRef.current = value;
                    setText(value);
                  }}
                  placeholder={config.placeholder}
                  placeholderTextColor={COLORS.grayLight}
                  multiline
                  textAlignVertical="top"
                  maxLength={500}
                  editable={!debate || side !== null}
                />
                <Text style={styles.note}>
                  Your answer is sent to our server to be scored, and may be read by an AI service. Please leave out personal details.
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !canSubmit }}
                  style={[styles.button, !canSubmit && styles.disabled]}
                  disabled={!canSubmit}
                  onPress={() => { playClick(); lock(); }}
                >
                  <Text style={styles.buttonText}>Submit response</Text>
                </TouchableOpacity>
              </View>
            )}
          </QuestionSlide>
        </>
      ) : null}
    </GameFrame>
  );
}

function ReviewCard({ number, served, entry, answer }: {
  number: number;
  served: { prompt: string; perspectives?: string[] };
  entry: SubmitSessionResult['items'][number];
  answer?: { text?: string; side?: 'for' | 'against'; perspectiveIndex?: number };
}) {
  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewHeading}>
        <Text style={styles.reviewNumber}>PROMPT {number}</Text>
        <Text style={styles.reviewPoints}>{entry.points.total} pts</Text>
      </View>
      <Text style={styles.reviewPrompt}>{served.prompt}</Text>
      {answer?.side ? <Text style={styles.reviewLine}>Your side: {SIDES[answer.side]}</Text> : null}
      {answer?.perspectiveIndex !== undefined ? (
        <Text style={styles.reviewLine}>You chose: {served.perspectives?.[answer.perspectiveIndex]}</Text>
      ) : null}
      {answer?.text ? <Text style={styles.reviewLine}>You wrote: {answer.text}</Text> : null}
      {!entry.correct ? (
        <Text style={styles.reviewReason}>{GATE_MESSAGES[entry.gateFailure ?? ''] ?? 'Not scored.'}</Text>
      ) : entry.criteria ? (
        <View style={styles.criteria}>
          {CRITERIA.map(([key, label]) => (
            <Text key={key} style={styles.criterion}>{label} {entry.criteria![key]}/10</Text>
          ))}
        </View>
      ) : null}
      {entry.feedback ? <Text style={styles.reviewReason}>{entry.feedback}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  status: { minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: SPACING.md },
  statusText: { maxWidth: 300, color: COLORS.gray, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  slide: { gap: SPACING.md },
  promptCard: { alignItems: 'center', gap: SPACING.sm, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 24, padding: SPACING.xl, ...SHADOWS.md },
  category: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase' },
  prompt: { color: COLORS.dark, fontSize: 19, lineHeight: 28, fontWeight: '800', textAlign: 'center' },
  option: { minHeight: 50, alignItems: 'center', justifyContent: 'center', padding: SPACING.md, backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 16, ...SHADOWS.sm },
  optionPicked: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  optionText: { color: COLORS.dark, fontSize: 13, lineHeight: 19, fontWeight: '800', textAlign: 'center' },
  sideRow: { flexDirection: 'row', gap: SPACING.md },
  sideButton: { flex: 1 },
  form: { gap: SPACING.sm },
  inputTitle: { color: COLORS.dark, fontSize: 14, fontWeight: '700' },
  input: { minHeight: 110, maxHeight: 180, color: COLORS.dark, backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 15, padding: SPACING.md, fontSize: 14, lineHeight: 20 },
  note: { color: COLORS.gray, fontSize: 11, lineHeight: 16 },
  lockedCard: { gap: SPACING.sm, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 18, padding: SPACING.md },
  lockedTitle: { color: COLORS.dark, fontSize: 15, fontWeight: '800' },
  button: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.lg, backgroundColor: COLORS.primary, borderRadius: 14 },
  disabled: { opacity: 0.45 },
  buttonText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  review: { width: '100%', gap: SPACING.sm },
  reviewTitle: { color: COLORS.dark, fontSize: 13, fontWeight: '900' },
  reviewCard: { gap: 6, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, padding: SPACING.md },
  reviewHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewNumber: { color: COLORS.gray, fontSize: 10, fontWeight: '900' },
  reviewPoints: { color: COLORS.dark, fontSize: 12, fontWeight: '900' },
  reviewPrompt: { color: COLORS.dark, fontSize: 13, fontWeight: '800', lineHeight: 19 },
  reviewLine: { color: COLORS.gray, fontSize: 12, lineHeight: 18 },
  reviewReason: { color: COLORS.dark, fontSize: 12, lineHeight: 18, fontWeight: '700' },
  criteria: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  criterion: { color: COLORS.blueDark, fontSize: 11, fontWeight: '800' },
});
