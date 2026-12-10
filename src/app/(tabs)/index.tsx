import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useRouter } from 'expo-router';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Clock3,
  Flame,
  Gamepad2,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { FadeInView } from '@/components/FadeInView';
import { GAME_CATALOG, type GameDefinition } from '@/data/games';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import { useQuestionBank } from '@/hooks/useQuestionBank';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { XP_PER_LEVEL } from '@/lib/playerProgress';
import { getFirebaseDb } from '@/lib/firebase';
import { useQuizStore } from '@/store/useQuizStore';

type LeaderboardPreview = { id: string; name: string; score: number };

function getDailyGame(): GameDefinition {
  const choices = GAME_CATALOG.filter(game => game.available && game.id !== 'trivia-sprint');
  const dayIndex = Math.floor(Date.now() / 86_400_000) % choices.length;
  return choices[dayIndex];
}

function formatRelativeDate(timestamp: number) {
  const days = Math.floor((Date.now() - timestamp) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

export default function PlayScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { progress } = usePlayerProgress(user?.uid ?? null, authLoading);
  const { questions, ready: questionBankReady, error: questionBankError } = useQuestionBank();
  const { startQuiz } = useQuizStore();
  const { playClick } = useSoundEffects();
  const [leaders, setLeaders] = useState<LeaderboardPreview[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);

  const dailyGame = useMemo(getDailyGame, []);
  const level = Math.floor(progress.xp / XP_PER_LEVEL) + 1;
  const levelXp = progress.xp % XP_PER_LEVEL;
  const recentGame = progress.gameHistory[0];
  const categoryHighlight = Object.entries(progress.categoryStats)
    .sort((left, right) => right[1].gamesPlayed - left[1].gamesPlayed)[0];

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) {
      setLeaderboardLoading(false);
      setLeaderboardError('Connect to Firebase to see the live leaderboard.');
      return undefined;
    }

    return onSnapshot(
      query(collection(db, 'leaderboard'), orderBy('score', 'desc'), limit(10)),
      snapshot => {
        const bestByPlayer = new Map<string, LeaderboardPreview>();
        snapshot.docs.forEach(document => {
          const data = document.data();
          const playerId = typeof data.uid === 'string' ? data.uid : document.id;
          const entry = {
            id: playerId,
            name: typeof data.name === 'string' ? data.name : 'Player',
            score: typeof data.score === 'number' ? data.score : 0,
          };
          if (!bestByPlayer.has(playerId)) bestByPlayer.set(playerId, entry);
        });
        setLeaders([...bestByPlayer.values()].slice(0, 3));
        setLeaderboardError(null);
        setLeaderboardLoading(false);
      },
      error => {
        console.warn('Home leaderboard preview error:', error);
        setLeaderboardError('Leaderboard preview is unavailable right now.');
        setLeaderboardLoading(false);
      },
    );
  }, []);

  const playGame = (gameId: string) => {
    playClick();
    if (gameId === 'trivia-sprint') {
      if (!questionBankReady || questions.length === 0) return;
      const selected = [...questions]
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.min(10, questions.length));
      startQuiz(selected);
      router.push('/quiz');
      return;
    }
    router.push({ pathname: '/games/[mode]', params: { mode: gameId } });
  };

  const suggestedGames = GAME_CATALOG
    .filter(game => game.available && game.id !== dailyGame.id && game.id !== 'trivia-sprint')
    .slice(0, 3);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Image
            source={require('../../../assets/TOR.png')}
            style={styles.brandImage}
            accessibilityLabel="The Unpacking with Ayomiposi Balogun logo"
          />
          <View style={styles.brandCopy}>
            <Text style={styles.wordmark}>THE UNPACKING</Text>
            <Text style={styles.greeting}>Ready to play{user?.displayName ? `, ${user.displayName}` : ''}?</Text>
          </View>
          <View style={styles.streakBadge}>
            <Flame size={17} color={COLORS.orange} fill={COLORS.orangeLight} />
            <Text style={styles.streakText}>{progress.currentDailyStreak} day{progress.currentDailyStreak === 1 ? '' : 's'}</Text>
          </View>
        </View>
        {questionBankError && (
          <View accessibilityRole="alert" style={styles.questionWarning}>
            <Text style={styles.questionWarningText}>{questionBankError}</Text>
          </View>
        )}

        <FadeInView>
          <View style={styles.heroCard}>
            <View style={styles.heroTopline}>
              <View style={styles.heroTag}>
                <Sparkles size={13} color={COLORS.primary} />
                <Text style={styles.heroTagText}>TODAY'S PICK</Text>
              </View>
              <Text style={styles.levelText}>LEVEL {level}</Text>
            </View>
            <Text style={styles.heroTitle}>Think. Play. Unpack.</Text>
            <Text style={styles.heroSubtitle}>A few minutes of thoughtful fun for curious minds and meaningful conversations.</Text>
            <View style={styles.levelTrack}>
              <View style={[styles.levelFill, { width: `${Math.min(100, (levelXp / XP_PER_LEVEL) * 100)}%` }]} />
            </View>
            <Text style={styles.levelProgress}>{levelXp} / {XP_PER_LEVEL} XP to level {level + 1}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.primaryButton}
              onPress={() => playGame(dailyGame.id)}
            >
              <Play size={16} color={COLORS.white} fill={COLORS.white} />
              <Text style={styles.primaryButtonText}>Play today’s pick</Text>
            </TouchableOpacity>
          </View>
        </FadeInView>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>Daily challenge</Text>
            <Text style={styles.sectionSubtitle}>A fresh way to play, every day.</Text>
          </View>
          <Text style={styles.dailyLabel}>TODAY</Text>
        </View>
        <FadeInView delay={60}>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.dailyCard}
            onPress={() => playGame(dailyGame.id)}
          >
            <View style={styles.dailyIcon}><Text style={styles.dailyEmoji}>{dailyGame.emoji}</Text></View>
            <View style={styles.dailyCopy}>
              <Text style={styles.dailyTitle}>{dailyGame.title}</Text>
              <Text style={styles.dailyDescription} numberOfLines={2}>{dailyGame.description}</Text>
            </View>
            <ChevronRight size={19} color={COLORS.grayLight} />
          </TouchableOpacity>
        </FadeInView>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>Pick your game</Text>
            <Text style={styles.sectionSubtitle}>Different modes, same good energy.</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/(tabs)/games')}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.gameList}>
          {suggestedGames.map(game => (
            <TouchableOpacity
              accessibilityRole="button"
              key={game.id}
              style={styles.gameRow}
              onPress={() => playGame(game.id)}
            >
              <View style={styles.gameEmojiWrap}><Text style={styles.gameEmoji}>{game.emoji}</Text></View>
              <View style={styles.gameCopy}>
                <Text style={styles.gameTitle}>{game.title}</Text>
                <Text style={styles.gameMeta}>{game.duration} · {game.format.replaceAll('-', ' ')}</Text>
              </View>
              <ArrowUpRight size={17} color={COLORS.blueDark} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Text style={styles.sectionSubtitle}>Your latest rounds and personal bests.</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/(tabs)/profile')}>
            <Text style={styles.seeAll}>Profile</Text>
          </TouchableOpacity>
        </View>
        {recentGame ? (
          <View style={styles.recentCard}>
            <View style={styles.recentIcon}><Clock3 size={17} color={COLORS.blueDark} /></View>
            <View style={styles.recentCopy}>
              <Text style={styles.recentTitle}>{recentGame.title}</Text>
              <Text style={styles.recentMeta}>{formatRelativeDate(recentGame.completedAt)} · {recentGame.xpEarned} XP earned</Text>
            </View>
            <View style={styles.recentScoreWrap}>
              <Text style={styles.recentScore}>{recentGame.score}</Text>
              <Text style={styles.recentBest}>BEST {progress.personalBests[recentGame.gameId] ?? recentGame.score}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Gamepad2 size={20} color={COLORS.grayLight} />
            <Text style={styles.emptyText}>Your first round will show up here.</Text>
          </View>
        )}
        {categoryHighlight && (
          <View style={styles.categoryLine}>
            <BookOpen size={15} color={COLORS.purple} />
            <Text style={styles.categoryText}>
              Your most-played category is <Text style={styles.categoryBold}>{categoryHighlight[0]}</Text> ({categoryHighlight[1].gamesPlayed} rounds).
            </Text>
          </View>
        )}

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>Leaderboard</Text>
            <Text style={styles.sectionSubtitle}>Today’s top players.</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/(tabs)/compete')}>
            <Text style={styles.seeAll}>View all</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.leaderboardCard}>
          {leaderboardLoading ? (
            <ActivityIndicator color={COLORS.primaryDark} />
          ) : leaders.length > 0 ? leaders.map((leader, index) => (
            <View key={leader.id} style={styles.leaderRow}>
              <View style={[styles.rankBadge, index === 0 && styles.rankFirst]}>
                <Text style={[styles.rankText, index === 0 && styles.rankFirstText]}>{index + 1}</Text>
              </View>
              <Text style={styles.leaderName} numberOfLines={1}>{leader.name}</Text>
              <View style={styles.leaderScoreWrap}>
                <Trophy size={13} color={COLORS.primaryDark} />
                <Text style={styles.leaderScore}>{leader.score.toLocaleString()}</Text>
              </View>
            </View>
          )) : (
            <Text style={styles.leaderboardEmpty}>
              {leaderboardError ?? 'Play a round to get the leaderboard started.'}
            </Text>
          )}
        </View>

        <View style={styles.footer}><Text style={styles.footerText}>THINK · PLAY · UNPACK</Text></View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40, gap: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  brandImage: { width: 52, height: 52, borderRadius: 13 },
  brandCopy: { flex: 1 },
  wordmark: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  greeting: { marginTop: 3, color: COLORS.dark, fontSize: 20, lineHeight: 26, fontWeight: '900' },
  streakBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFF5E8', borderWidth: 1, borderColor: '#F8DFBF', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 8 },
  streakText: { color: '#8A4D12', fontSize: 12, fontWeight: '900' },
  questionWarning: { backgroundColor: COLORS.orangeLight, borderRadius: 12, padding: SPACING.md },
  questionWarningText: { color: COLORS.dark, fontSize: 10, lineHeight: 15 },
  heroCard: { backgroundColor: COLORS.dark, borderRadius: 22, padding: 22, shadowColor: '#171A24', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 18, elevation: 6 },
  heroTopline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroTag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.white, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  heroTagText: { color: COLORS.primaryDark, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  levelText: { color: '#C8CBD3', fontSize: 10, fontWeight: '900', letterSpacing: 0.7 },
  heroTitle: { marginTop: 18, color: COLORS.white, fontSize: 32, lineHeight: 38, fontWeight: '900' },
  heroSubtitle: { marginTop: 8, maxWidth: 520, color: '#CDD0D8', fontSize: 14, lineHeight: 21 },
  levelTrack: { height: 7, marginTop: 18, backgroundColor: '#343844', borderRadius: 7, overflow: 'hidden' },
  levelFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 7 },
  levelProgress: { marginTop: 7, color: '#C8CBD3', fontSize: 11, fontWeight: '700' },
  primaryButton: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 18, backgroundColor: COLORS.primary, borderRadius: 12 },
  primaryButtonText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  sectionTitle: { color: COLORS.dark, fontSize: 19, lineHeight: 24, fontWeight: '900' },
  sectionSubtitle: { marginTop: 3, color: COLORS.gray, fontSize: 12, lineHeight: 17 },
  dailyLabel: { color: COLORS.greenDark, backgroundColor: COLORS.greenLight, overflow: 'hidden', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
  dailyCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, padding: 14, ...SHADOWS.sm },
  dailyIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 14 },
  dailyEmoji: { fontSize: 25 },
  dailyCopy: { flex: 1, gap: 4 },
  dailyTitle: { color: COLORS.dark, fontSize: 15, lineHeight: 20, fontWeight: '900' },
  dailyDescription: { color: COLORS.gray, fontSize: 12, lineHeight: 17 },
  seeAll: { color: COLORS.blueDark, fontSize: 11, fontWeight: '900' },
  gameList: { gap: SPACING.sm },
  gameRow: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, padding: 14 },
  gameEmojiWrap: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.blueLight, borderRadius: 13 },
  gameEmoji: { fontSize: 22 },
  gameCopy: { flex: 1, gap: 3 },
  gameTitle: { color: COLORS.dark, fontSize: 14, lineHeight: 19, fontWeight: '900' },
  gameMeta: { color: COLORS.gray, fontSize: 11, textTransform: 'capitalize' },
  recentCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 17, padding: SPACING.md },
  recentIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.blueLight, borderRadius: 12 },
  recentCopy: { flex: 1, gap: 3 },
  recentTitle: { color: COLORS.dark, fontSize: 12, fontWeight: '900' },
  recentMeta: { color: COLORS.gray, fontSize: 9 },
  recentScoreWrap: { alignItems: 'flex-end', gap: 2 },
  recentScore: { color: COLORS.dark, fontSize: 16, fontWeight: '900' },
  recentBest: { color: COLORS.primaryDark, fontSize: 8, fontWeight: '900' },
  emptyCard: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, paddingHorizontal: SPACING.md },
  emptyText: { color: COLORS.gray, fontSize: 11 },
  categoryLine: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 2 },
  categoryText: { color: COLORS.gray, fontSize: 10 },
  categoryBold: { color: COLORS.dark, fontWeight: '900' },
  leaderboardCard: { minHeight: 78, justifyContent: 'center', gap: SPACING.sm, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 17, padding: SPACING.md },
  leaderRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  rankBadge: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.borderLight, borderRadius: 8 },
  rankFirst: { backgroundColor: COLORS.primaryLight },
  rankText: { color: COLORS.gray, fontSize: 10, fontWeight: '900' },
  rankFirstText: { color: COLORS.primaryDark },
  leaderName: { flex: 1, color: COLORS.dark, fontSize: 11, fontWeight: '800' },
  leaderScoreWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  leaderScore: { color: COLORS.dark, fontSize: 11, fontWeight: '900' },
  leaderboardEmpty: { color: COLORS.gray, fontSize: 10, lineHeight: 15, textAlign: 'center' },
  footer: { alignItems: 'center', paddingTop: SPACING.md },
  footerText: { color: COLORS.grayLight, fontSize: 8, fontWeight: '900', letterSpacing: 1.5 },
});
