import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CheckCircle2, XCircle } from 'lucide-react-native';
import { Text, TextInput } from '@/components/AppText';
import { GameFrame, GameSummary } from '@/components/games/GameFrame';
import { QuestionSlide, TimerBar } from '@/components/ui';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { useServerRound } from '@/hooks/useServerRound';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import type { BackendGameId } from '@/lib/api';
import {
  calculateRoundRewards,
  getLocalDateKey,
  getPreviousLocalDateKey,
  getWeekKey,
  recordGameResult,
} from '@/lib/playerProgress';

type ServerChoiceRoundProps = {
  gameId: BackendGameId;
  title: string;
  subtitle: string;
  category: string;
  /** Small heading above each prompt. */
  eyebrow: string;
  /** False for games the player isn't raced on. The server's limit still applies. */
  timed?: boolean;
  completeTitle: string;
  /** Set for a friend challenge, which is played once. */
  challengeId?: string;
};

/**
 * A round of a knowledge game played on the server, answered by picking an
 * option or, when the item has a `letter`, by typing. The server picks the items,
 * the phone collects one answer each, and the server grades them all at the
 * end. Nothing is marked right or wrong before then.
 */
export function ServerChoiceRound({
  gameId,
  title,
  subtitle,
  category,
  eyebrow,
  timed = true,
  completeTitle,
  challengeId,
}: ServerChoiceRoundProps) {
  const router = useRouter();
  const { playClick } = useSoundEffects();

  const { phase, session, result, error, canResend, answersRef, start, send } = useServerRound(gameId, (graded, current, now) => {
    const rewards = calculateRoundRewards(current, {
      type: 'standard',
      id: gameId,
      weekKey: getWeekKey(now),
      today: getLocalDateKey(now),
      previousDay: getPreviousLocalDateKey(now),
      correctAnswers: graded.correctAnswers,
      totalQuestions: graded.totalItems,
      bestQuestionStreak: graded.bestStreak,
      answers: graded.items.map(entry => ({ questionId: entry.itemId, isCorrect: entry.correct })),
      questions: graded.items.map(entry => ({ id: entry.itemId, category })),
    });
    return recordGameResult(rewards.progress, {
      gameId,
      title,
      category,
      score: graded.score,
      correctAnswers: graded.correctAnswers,
      totalQuestions: graded.totalItems,
      xpEarned: graded.progress.xpEarned,
      challengeId,
    });
  }, challengeId);

  const [index, setIndex] = useState(0);
  /** The option picked (0 once a typed answer is in); -1 when time ran out, null while open. */
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [timeLeft, setTimeLeft] = useState(0);

  const lockedRef = useRef(false);
  const shownAtRef = useRef(0);

  const item = session?.items[index];
  const limit = item?.timeLimitSec ?? 0;

  /** Records one answer. `choiceIndex` is -1 when time ran out. */
  const lock = useCallback((choiceIndex: number, typed?: string) => {
    if (lockedRef.current || !item) return;
    lockedRef.current = true;
    answersRef.current.push({
      itemId: item.id,
      timeMs: Math.min(item.timeLimitSec * 1000, Math.max(0, Date.now() - shownAtRef.current)),
      ...(typed !== undefined
        ? (typed.trim() ? { text: typed.trim() } : {})
        : choiceIndex >= 0 ? { choiceIndex } : {}),
    });
    setPicked(choiceIndex);
  }, [answersRef, item]);

  useEffect(() => {
    if (phase !== 'playing' || !item || picked !== null) return undefined;
    shownAtRef.current = Date.now();
    lockedRef.current = false;
    setTimeLeft(item.timeLimitSec);
    if (!timed) return undefined;
    const interval = setInterval(() => {
      const left = Math.max(0, Math.ceil(item.timeLimitSec - (Date.now() - shownAtRef.current) / 1000));
      setTimeLeft(left);
      if (left === 0) {
        clearInterval(interval);
        lock(-1);
      }
    }, 250);
    return () => clearInterval(interval);
    // `lock` changes only with `item`, and `picked` going back to null is what opens a question.
  }, [phase, item, picked, timed, lock]);

  const advance = () => {
    if (!session) return;
    playClick();
    if (index + 1 >= session.items.length) {
      void send();
      return;
    }
    setIndex(index + 1);
    setPicked(null);
    setText('');
  };

  const replay = () => {
    playClick();
    lockedRef.current = false;
    setIndex(0);
    setPicked(null);
    setText('');
    void start();
  };

  if (phase === 'done' && result && session) {
    const graded = new Map(result.items.map(entry => [entry.itemId, entry]));
    return (
      <GameSummary
        title={completeTitle}
        message={`You got ${result.correctAnswers} of ${result.totalItems} right.`}
        score={result.score}
        xp={result.progress.xpEarned}
        correct={result.correctAnswers}
        total={result.totalItems}
        onReplay={challengeId ? undefined : replay}
        challengeId={challengeId}
        challengeScoreSync={challengeId ? { status: 'saved', message: 'Your result is saved to this friend challenge.' } : undefined}
      >
        <View style={styles.review}>
          <Text style={styles.reviewTitle}>Your answers</Text>
          {session.items.map((served, position) => {
            const entry = graded.get(served.id);
            if (!entry) return null;
            const answer = answersRef.current.find(given => given.itemId === served.id);
            const given = answer?.choiceIndex !== undefined ? served.options?.[answer.choiceIndex] : answer?.text;
            return (
              <View key={served.id} style={styles.reviewCard}>
                <View style={styles.reviewHeading}>
                  <Text style={styles.reviewNumber}>QUESTION {position + 1}</Text>
                  <View style={styles.reviewMark}>
                    {entry.correct ? <CheckCircle2 size={14} color={COLORS.green} /> : <XCircle size={14} color={COLORS.red} />}
                    <Text style={styles.reviewMarkText}>{entry.correct ? 'Got it' : 'Missed'}</Text>
                  </View>
                </View>
                <Text style={styles.reviewPrompt}>{served.prompt}</Text>
                <Text style={styles.reviewLine}>Your answer: {given ?? 'No answer'}</Text>
                {!entry.correct && <Text style={styles.reviewAnswer}>Correct answer: {entry.correctAnswer}</Text>}
                {entry.explanation ? <Text style={styles.reviewLine}>{entry.explanation}</Text> : null}
                {entry.reference ? <Text style={styles.reviewReference}>KJV: {entry.reference}</Text> : null}
              </View>
            );
          })}
        </View>
      </GameSummary>
    );
  }

  const total = session?.items.length ?? 1;
  return (
    <GameFrame title={title} subtitle={subtitle} current={index + 1} total={total}>
      {phase === 'loading' || phase === 'marking' ? (
        <View style={styles.status}>
          <ActivityIndicator color={COLORS.primaryDark} />
          <Text style={styles.statusText}>{phase === 'loading' ? 'Starting your round…' : 'Marking your answers…'}</Text>
          {phase === 'loading' && <Text style={styles.statusText}>The first round of the day can take up to a minute.</Text>}
        </View>
      ) : phase === 'error' ? (
        <View style={styles.status}>
          <Text accessibilityRole="alert" style={styles.statusText}>{error}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.button}
            onPress={canResend
              ? () => void send()
              : challengeId ? () => router.replace({ pathname: '/(tabs)/compete', params: { tab: 'challenge' } }) : replay}
          >
            <Text style={styles.buttonText}>
              {canResend ? 'Send Again' : challengeId ? 'Back to Challenges' : session ? 'Play Again' : 'Try Again'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : item ? (
        <>
          {timed && <TimerBar timeLeft={timeLeft} totalTime={limit} label="Answers are marked at the end" />}
          <QuestionSlide slideKey={index} style={styles.slide}>
            <View style={styles.promptCard}>
              <Text style={styles.eyebrow}>{eyebrow}</Text>
              {item.letter ? <Text style={styles.letter}>{item.letter}</Text> : null}
              <Text style={styles.prompt}>{item.prompt}</Text>
            </View>
            {(item.options ?? []).map((option, position) => (
              <TouchableOpacity
                key={`${item.id}-${position}`}
                accessibilityRole="button"
                accessibilityState={{ selected: picked === position, disabled: picked !== null }}
                style={[
                  styles.option,
                  picked === position && styles.optionPicked,
                  picked !== null && picked !== position && styles.optionDimmed,
                ]}
                disabled={picked !== null}
                onPress={() => { playClick(); lock(position); }}
              >
                <Text style={styles.optionText}>{option}</Text>
              </TouchableOpacity>
            ))}
            {item.letter && picked === null && (
              <>
                <TextInput
                  accessibilityLabel={`Answer beginning with ${item.letter}`}
                  style={styles.input}
                  value={text}
                  onChangeText={setText}
                  placeholder={`A Bible answer beginning with ${item.letter}…`}
                  placeholderTextColor={COLORS.grayLight}
                  autoCapitalize="words"
                  autoCorrect={false}
                  maxLength={60}
                  returnKeyType="done"
                  onSubmitEditing={() => lock(0, text)}
                />
                <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={() => { playClick(); lock(0, text); }}>
                  <Text style={styles.buttonText}>Lock in answer</Text>
                </TouchableOpacity>
              </>
            )}
            {picked !== null && (
              <View style={styles.lockedCard}>
                <Text style={styles.lockedTitle}>{picked === -1 ? '⏰ Time’s up' : '🔒 Answer locked in'}</Text>
                <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={advance}>
                  <Text style={styles.buttonText}>{index + 1 === total ? 'See results' : 'Next'}</Text>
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
  status: { minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: SPACING.md },
  statusText: { maxWidth: 300, color: COLORS.gray, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  slide: { gap: SPACING.md },
  promptCard: { alignItems: 'center', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 24, padding: SPACING.xl, ...SHADOWS.md },
  eyebrow: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  prompt: { marginTop: SPACING.md, color: COLORS.dark, fontSize: 20, lineHeight: 29, fontWeight: '800', textAlign: 'center' },
  letter: { color: COLORS.primaryDark, fontSize: 56, fontWeight: '700', lineHeight: 64 },
  input: { minHeight: 52, color: COLORS.dark, backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 14, paddingHorizontal: SPACING.md, fontSize: 15 },
  option: { minHeight: 56, alignItems: 'center', justifyContent: 'center', padding: SPACING.md, backgroundColor: COLORS.surface, borderWidth: 1.5, borderBottomWidth: 4, borderColor: COLORS.border, borderBottomColor: COLORS.borderDark, borderRadius: 16, ...SHADOWS.sm },
  optionPicked: { borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight },
  optionDimmed: { opacity: 0.5 },
  optionText: { color: COLORS.dark, fontSize: 15, fontWeight: '900', textAlign: 'center' },
  lockedCard: { gap: SPACING.sm, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 18, padding: SPACING.md },
  lockedTitle: { color: COLORS.dark, fontSize: 15, fontWeight: '800' },
  button: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.lg, backgroundColor: COLORS.primary, borderRadius: 14 },
  buttonText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  review: { width: '100%', gap: SPACING.sm },
  reviewTitle: { color: COLORS.dark, fontSize: 13, fontWeight: '900' },
  reviewCard: { gap: 6, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, padding: SPACING.md },
  reviewHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewNumber: { color: COLORS.gray, fontSize: 10, fontWeight: '900' },
  reviewMark: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  reviewMarkText: { color: COLORS.dark, fontSize: 11, fontWeight: '900' },
  reviewPrompt: { color: COLORS.dark, fontSize: 13, fontWeight: '800', lineHeight: 19 },
  reviewLine: { color: COLORS.gray, fontSize: 12, lineHeight: 18 },
  reviewAnswer: { color: COLORS.dark, fontSize: 12, fontWeight: '800' },
  reviewReference: { color: COLORS.blueDark, fontSize: 11, fontWeight: '800' },
});
