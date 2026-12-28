import React, { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { ArrowLeft, RotateCcw, Share2, Swords, Trophy } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { COLORS, SHADOWS, SPACING, TABULAR_NUMS } from '@/constants/theme';
import { ConfirmModal, GameButton, ResultsCelebration } from '@/components/ui';
import { getChallengeScores, type ChallengeScoreEntry } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import type { ChallengeScoreSync } from '@/hooks/useGameProgress';

type GameFrameProps = {
  title: string;
  subtitle: string;
  current: number;
  total: number;
  /** Left out when the score is only known at the end. */
  score?: number;
  children: ReactNode;
};

export function GameFrame({ title, subtitle, current, total, score, children }: GameFrameProps) {
  const router = useRouter();
  const [exitModalVisible, setExitModalVisible] = useState(false);

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Return to game library"
          style={styles.backButton}
          onPress={() => setExitModalVisible(true)}
        >
          <ArrowLeft size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <View style={styles.topBarCopy}>
          <Text style={styles.topTitle}>{title}</Text>
          <Text style={styles.topSubtitle}>{subtitle}</Text>
        </View>
        {score !== undefined && (
          <View style={styles.scoreBadge} accessibilityLabel={`Score ${score.toLocaleString()}`}>
            <Text style={styles.scoreBadgeLabel}>SCORE</Text>
            <Text style={styles.scoreBadgeText}>{score}</Text>
          </View>
        )}
      </View>
      <View style={styles.progressWrap}>
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>ROUND {Math.min(current, total)} OF {total}</Text>
          <Text style={styles.progressText}>{Math.round((Math.min(current, total) / total) * 100)}%</Text>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: total, now: Math.min(current, total), text: `Round ${Math.min(current, total)} of ${total}` }}
          style={styles.progressTrack}
        >
          <View style={[styles.progressFill, { width: `${(Math.min(current, total) / total) * 100}%` }]} />
        </View>
      </View>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmModal
        visible={exitModalVisible}
        title="Leave this round?"
        message="Your current round progress won’t be saved if you go back now."
        confirmLabel="Leave Round"
        cancelLabel="Keep Playing"
        tone="danger"
        onConfirm={() => {
          setExitModalVisible(false);
          router.replace('/(tabs)/games');
        }}
        onCancel={() => setExitModalVisible(false)}
      />
    </SafeAreaView>
  );
}

type GameSummaryProps = {
  title: string;
  message: string;
  score: number;
  xp: number;
  correct?: number;
  total?: number;
  onReplay?: () => void;
  challengeId?: string;
  challengeScoreSync?: ChallengeScoreSync;
  /** Extra content, shown above the buttons. */
  children?: ReactNode;
};

export function ChallengeResultsPanel({
  challengeId,
  submissionMessage,
  submissionError,
}: {
  challengeId: string;
  userId?: string;
  submissionMessage?: string | null;
  submissionError?: boolean;
}) {
  const [scores, setScores] = useState<ChallengeScoreEntry[]>([]);
  const [code, setCode] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadScores = async () => {
      try {
        const result = await getChallengeScores(challengeId);
        if (!active) return;
        setScores(result.entries);
        setCode(result.code);
        setOutcome(result.outcome);
        setError(null);
      } catch (fetchError) {
        console.warn('Friend challenge comparison error:', fetchError);
        if (!active) return;
        setError(fetchError instanceof Error
          ? fetchError.message
          : 'Could not load scores for this friend challenge.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadScores();
    const interval = setInterval(() => {
      void loadScores();
    }, 12000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [challengeId]);

  return (
    <View style={styles.challengeCard}>
      <Text style={styles.challengeTitle}>Friend challenge</Text>
      {code && <Text style={styles.challengeCode}>CODE {code}</Text>}
      {outcome && (
        <Text style={styles.challengeStatus}>
          Status: {outcome.charAt(0).toUpperCase() + outcome.slice(1)}
        </Text>
      )}
      {submissionMessage && (
        <Text
          accessibilityRole={submissionError ? 'alert' : undefined}
          style={submissionError ? styles.challengeError : styles.challengeStatus}
        >
          {submissionMessage}
        </Text>
      )}
      {loading ? (
        <View style={styles.challengeLoading}>
          <ActivityIndicator size="small" color={COLORS.primaryDark} />
          <Text style={styles.challengeStatus}>Loading challenge scores…</Text>
        </View>
      ) : error ? (
        <Text accessibilityRole="alert" style={styles.challengeError}>{error}</Text>
      ) : scores.length > 0 ? scores.map((entry, index) => (
        <View key={`${entry.rank}-${entry.displayName}-${index}`} style={styles.challengeScoreRow}>
          <Text style={styles.challengeRank}>#{entry.rank}</Text>
          <Text style={styles.challengePlayer} numberOfLines={1}>
            {entry.isMe ? 'You' : entry.displayName}
            {entry.isWinner ? ' · Winner' : ''}
          </Text>
          <Text style={styles.challengeScore}>{entry.score.toLocaleString()}</Text>
        </View>
      )) : (
        <Text style={styles.challengeStatus}>No scores yet—your friend’s result will appear here.</Text>
      )}
    </View>
  );
}

export function GameSummary({
  title,
  message,
  score,
  xp,
  correct,
  total,
  onReplay,
  challengeId,
  challengeScoreSync,
  children,
}: GameSummaryProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [shareError, setShareError] = useState<string | null>(null);
  // A friend challenge is played once, so it has a result but no replay.
  const isCompletedRound = Boolean(onReplay || challengeId);

  const shareScore = async () => {
    const text = challengeId
      ? `I scored ${score.toLocaleString()} in a friend challenge on THE UNPACKING: Play Along.`
      : `I scored ${score.toLocaleString()} in ${title} on THE UNPACKING: Play Along. Think you can beat it?`;
    try {
      await Share.share({ message: text });
      setShareError(null);
    } catch (error) {
      setShareError(error instanceof Error ? error.message : 'Could not share your result.');
    }
  };

  const openFriendChallenge = () => {
    if (!user || user.isAnonymous) {
      router.push({ pathname: '/(tabs)/profile', params: { account: '1' } });
      return;
    }
    router.push({ pathname: '/(tabs)/compete', params: { tab: 'challenge' } });
  };

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.summaryContent} showsVerticalScrollIndicator={false}>
        <ResultsCelebration
          title={title}
          message={message}
          score={isCompletedRound ? score : 0}
          xp={isCompletedRound ? xp : 0}
          accuracy={isCompletedRound && correct !== undefined && total !== undefined && total > 0
            ? Math.round((correct / total) * 100)
            : undefined}
        />
        {isCompletedRound && correct !== undefined && total !== undefined && total > 0 && (
          <View style={styles.summaryStats}>
            <View style={styles.summaryStatCard}>
              <Text style={styles.summaryStatValue}>{correct} / {total}</Text>
              <Text style={styles.summaryStatLabel}>Correct</Text>
            </View>
            <View style={styles.summaryStatCard}>
              <Text style={styles.summaryStatValue}>{Math.round((correct / total) * 100)}%</Text>
              <Text style={styles.summaryStatLabel}>Accuracy</Text>
            </View>
          </View>
        )}
        {children}
        {challengeId && (
          <ChallengeResultsPanel
            challengeId={challengeId}
            userId={user?.uid ?? ''}
            submissionMessage={challengeScoreSync?.message}
            submissionError={challengeScoreSync?.status === 'error'}
          />
        )}
        {isCompletedRound && (
          <>
            {onReplay && (
              <GameButton
                label="Play Again"
                variant="primary"
                style={styles.replayButtonWrap}
                leftIcon={<RotateCcw size={17} color={COLORS.white} />}
                onPress={onReplay}
              />
            )}
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityHint={user && !user.isAnonymous ? 'Opens friend challenge setup' : 'Opens account creation'}
              style={styles.challengeButton}
              onPress={openFriendChallenge}
            >
              <Swords size={17} color={COLORS.primaryDark} />
              <Text style={styles.challengeButtonText}>
                {user && !user.isAnonymous ? 'Challenge a Friend' : 'Create an Account to Challenge Friends'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={styles.shareButton} onPress={shareScore}>
              <Share2 size={16} color={COLORS.blueDark} />
              <Text style={styles.shareText}>{challengeId ? 'Share Challenge Result' : 'Share Your Score'}</Text>
            </TouchableOpacity>
            {shareError && <Text accessibilityRole="alert" style={styles.challengeError}>{shareError}</Text>}
          </>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isCompletedRound ? 'Back to Games' : 'Return to the game library'}
          style={styles.homeButton}
          onPress={() => router.replace('/(tabs)/games')}
        >
          <Text style={styles.homeText}>Back to Games</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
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
    minWidth: 58,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  scoreBadgeLabel: { color: COLORS.primaryDark, fontSize: 8, fontWeight: '700', letterSpacing: 0.7 },
  scoreBadgeText: { fontSize: 14, fontWeight: '700', color: COLORS.dark, ...TABULAR_NUMS },
  progressWrap: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    gap: 8,
  },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6, color: COLORS.gray },
  progressTrack: { height: 8, backgroundColor: COLORS.border, borderRadius: 8, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 8 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', flexGrow: 1, padding: SPACING.lg, gap: SPACING.lg },
  summaryContent: { width: '100%', maxWidth: 760, alignSelf: 'center', flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl, paddingVertical: 32, gap: SPACING.md },
  summaryMark: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight, borderWidth: 1.5, borderColor: COLORS.primaryBorder, borderRadius: 26, ...SHADOWS.sm },
  summaryTitle: { color: COLORS.dark, fontSize: 26, fontWeight: '700', textAlign: 'center', letterSpacing: -0.4 },
  summaryMessage: { maxWidth: 480, color: COLORS.gray, fontSize: 14, textAlign: 'center', lineHeight: 21 },
  summaryCard: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 22,
    padding: 24,
    ...SHADOWS.sm,
  },
  summaryLabel: { color: COLORS.gray, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  summaryScore: { color: COLORS.dark, fontSize: 44, fontWeight: '700', marginTop: 4, letterSpacing: -1, ...TABULAR_NUMS },
  summaryXp: { color: COLORS.goldDark, backgroundColor: COLORS.goldLight, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 5, fontSize: 12, fontWeight: '700', marginTop: 8 },
  summaryStats: { width: '100%', flexDirection: 'row', gap: SPACING.sm },
  summaryStatCard: { flex: 1, alignItems: 'center', gap: 2, backgroundColor: COLORS.surface, borderRadius: 16, paddingVertical: 14, borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.sm },
  summaryStatValue: { color: COLORS.dark, fontSize: 16, fontWeight: '900' },
  summaryStatLabel: { color: COLORS.gray, fontSize: 10, fontWeight: '700' },
  challengeCard: {
    width: '100%',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: SPACING.md,
  },
  challengeTitle: { color: COLORS.dark, fontSize: 13, fontWeight: '900' },
  challengeCode: { color: COLORS.blueDark, fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  challengeStatus: { color: COLORS.gray, fontSize: 11, lineHeight: 16 },
  challengeError: { color: COLORS.redDark, fontSize: 11, lineHeight: 16 },
  challengeLoading: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  challengeScoreRow: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  challengeRank: { width: 28, color: COLORS.gray, fontSize: 11, fontWeight: '900' },
  challengePlayer: { flex: 1, color: COLORS.dark, fontSize: 12, fontWeight: '800' },
  challengeScore: { color: COLORS.dark, fontSize: 12, fontWeight: '900' },
  shareButton: {
    width: '100%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.blueLight,
    borderRadius: 13,
  },
  challengeButton: {
    width: '100%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
  },
  challengeButtonText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: '900', textAlign: 'center', flexShrink: 1 },
  shareText: { color: COLORS.blueDark, fontSize: 12, fontWeight: '900' },
  replayButtonWrap: {
    width: '100%',
  },
  replayButton: {
    width: '100%',
    minHeight: 48,
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 14,
  },
  replayText: { color: COLORS.white, fontSize: 14, fontWeight: '900' },
  homeButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACING.lg },
  homeText: { color: COLORS.gray, fontSize: 13, fontWeight: '800' },
});
