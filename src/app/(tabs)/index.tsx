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
  CheckCircle2,
  ChevronRight,
  Clock3,
  Flame,
  Gamepad2,
  LogIn,
  Play,
  RefreshCw,
  Swords,
  Trophy,
  X,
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
import { storage } from '@/lib/storage';
import { useQuizStore } from '@/store/useQuizStore';

type LeaderboardPreview = { id: string; name: string; score: number };
const FIRST_PLAY_GUIDE_KEY = 'play-along-first-play-guide-dismissed';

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

function formatCategoryLabel(category: string) {
  return category
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .split(' ')
    .map(word => word ? `${word.charAt(0).toUpperCase()}${word.slice(1)}` : word)
    .join(' ');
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
  const [leaderboardRetryKey, setLeaderboardRetryKey] = useState(0);
  const [showFirstPlayGuide, setShowFirstPlayGuide] = useState(false);

  const dailyGame = useMemo(getDailyGame, []);
  const level = Math.floor(progress.xp / XP_PER_LEVEL) + 1;
  const levelXp = progress.xp % XP_PER_LEVEL;
  const isRegisteredPlayer = Boolean(user && !user.isAnonymous);
  const recentGame = progress.gameHistory[0];
  const gamesPlayedById = progress.gameHistory.reduce<Record<string, number>>((counts, entry) => {
    counts[entry.gameId] = (counts[entry.gameId] ?? 0) + 1;
    return counts;
  }, {});
  const recentlyPlayedGameIds = new Set(progress.gameHistory.slice(0, 3).map(entry => entry.gameId));
  const categoryHighlight = Object.entries(progress.categoryStats)
    .sort((left, right) => right[1].gamesPlayed - left[1].gamesPlayed)[0];

  useEffect(() => {
    let active = true;
    storage.getItem(FIRST_PLAY_GUIDE_KEY).then(value => {
      if (active) setShowFirstPlayGuide(value !== 'true');
    });
    return () => {
      active = false;
    };
  }, []);

  const retryLeaderboard = () => {
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    setLeaderboardRetryKey(key => key + 1);
  };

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
  }, [leaderboardRetryKey]);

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

  const dismissFirstPlayGuide = () => {
    setShowFirstPlayGuide(false);
    void storage.setItem(FIRST_PLAY_GUIDE_KEY, 'true');
  };

  const suggestedGames = GAME_CATALOG
    .filter(game => game.available && game.id !== dailyGame.id && game.id !== 'trivia-sprint')
    .sort((left, right) => (
      (gamesPlayedById[left.id] ?? 0) - (gamesPlayedById[right.id] ?? 0)
      || Number(recentlyPlayedGameIds.has(left.id)) - Number(recentlyPlayedGameIds.has(right.id))
    ))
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
            <Text style={styles.greeting} numberOfLines={1}>
              Ready to play{user?.displayName ? `, ${user.displayName}` : ''}?
            </Text>
          </View>
          <View style={styles.headerActions}>
            <View style={styles.streakBadge}>
              <Flame size={17} color={COLORS.orange} fill={COLORS.orangeLight} />
              <Text style={styles.streakText}>{progress.currentDailyStreak} day{progress.currentDailyStreak === 1 ? '' : 's'}</Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={isRegisteredPlayer ? 'Open your profile' : 'Sign in or create an account'}
              style={styles.accountButton}
              onPress={() => router.push('/(tabs)/profile')}
            >
              {isRegisteredPlayer
                ? <Text style={styles.accountAvatar}>{progress.avatar}</Text>
                : <LogIn size={17} color={COLORS.primaryDark} />}
            </TouchableOpacity>
          </View>
        </View>
        {questionBankError && (
          <View accessibilityRole="alert" style={styles.questionWarning}>
            <View style={styles.warningIcon}>
              <CheckCircle2 size={17} color={COLORS.greenDark} />
            </View>
            <View style={styles.warningCopy}>
              <Text style={styles.warningTitle}>Your game is ready offline</Text>
              <Text style={styles.questionWarningText}>{questionBankError}</Text>
            </View>
          </View>
        )}

        <FadeInView>
          <View style={[styles.heroCard, { borderColor: dailyGame.categories.includes('bible') || dailyGame.categories.includes('faith') ? '#6652A6' : '#3D5879' }]}>
            <View style={styles.heroTopline}>
              <View style={styles.heroTag}>
                <Text style={styles.heroTagText}>TODAY'S PICK</Text>
              </View>
              <Text style={styles.levelText}>LEVEL {level}</Text>
            </View>
            <View style={styles.heroFeature}>
              <View style={styles.heroCopy}>
                <Text style={styles.heroEyebrow}>A FRESH CHALLENGE</Text>
                <Text style={styles.heroTitle}>{dailyGame.title}</Text>
                <Text style={styles.heroSubtitle} numberOfLines={2}>{dailyGame.description}</Text>
                <View style={styles.heroMeta}>
                  <Clock3 size={13} color="#C8CBD3" />
                  <Text style={styles.heroMetaText}>{dailyGame.duration}</Text>
                  <View style={styles.heroMetaDot} />
                  <Text style={styles.heroMetaText}>{dailyGame.format.replaceAll('-', ' ')}</Text>
                </View>
              </View>
              <View style={styles.heroArtwork}>
                <View style={styles.heroArtworkRing} />
                <Text style={styles.heroEmoji}>{dailyGame.emoji}</Text>
              </View>
            </View>
            <View style={styles.levelTrack}>
              <View style={[styles.levelFill, { width: `${Math.min(100, (levelXp / XP_PER_LEVEL) * 100)}%` }]} />
            </View>
            <Text
              accessibilityRole="progressbar"
              accessibilityLabel={`Level ${level} progress`}
              accessibilityValue={{ min: 0, max: XP_PER_LEVEL, now: levelXp }}
              style={styles.levelProgress}
            >
              {levelXp} / {XP_PER_LEVEL} XP to level {level + 1}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.primaryButton}
              onPress={() => playGame(dailyGame.id)}
            >
              <Play size={16} color={COLORS.white} fill={COLORS.white} />
              <Text style={styles.primaryButtonText}>Play today’s pick</Text>
              <ChevronRight size={17} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        </FadeInView>

        {showFirstPlayGuide && progress.gamesPlayed === 0 && (
          <View style={styles.firstPlayGuide}>
            <View style={styles.guideHeader}>
              <View style={styles.guideTitleWrap}>
                <View style={styles.guideIcon}><Gamepad2 size={16} color={COLORS.primaryDark} /></View>
                <Text style={styles.guideTitle}>Your first round, made simple</Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Dismiss first-play guide"
                hitSlop={8}
                style={styles.guideDismiss}
                onPress={dismissFirstPlayGuide}
              >
                <X size={17} color={COLORS.gray} />
              </TouchableOpacity>
            </View>
            <Text style={styles.guideDescription}>
              Pick a game, finish a round to earn XP, then invite a friend to play the same prompts.
            </Text>
            <View style={styles.guideSteps}>
              <View style={styles.guideStep}>
                <View style={styles.guideStepIcon}><Gamepad2 size={16} color={COLORS.blueDark} /></View>
                <Text style={styles.guideStepText}>Choose a game</Text>
              </View>
              <View style={styles.guideStep}>
                <View style={styles.guideStepIcon}><Flame size={16} color={COLORS.orange} /></View>
                <Text style={styles.guideStepText}>Play to build progress</Text>
              </View>
              <View style={styles.guideStep}>
                <View style={styles.guideStepIcon}><Swords size={16} color={COLORS.primaryDark} /></View>
                <Text style={styles.guideStepText}>Challenge a friend</Text>
              </View>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityHint="Opens the game library"
              style={styles.guideButton}
              onPress={() => router.push('/(tabs)/games')}
            >
              <Text style={styles.guideButtonText}>Browse games</Text>
              <ChevronRight size={17} color={COLORS.white} />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>Picked for you</Text>
            <Text style={styles.sectionSubtitle}>Games you’ve played least, so there’s always something new.</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/(tabs)/games')}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.gameList}>
          {suggestedGames.map(game => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Play ${game.title}`}
              key={game.id}
              style={styles.gameRow}
              onPress={() => playGame(game.id)}
            >
              <View style={styles.gameEmojiWrap}><Text style={styles.gameEmoji}>{game.emoji}</Text></View>
              <View style={styles.gameCopy}>
                <Text style={styles.gameTitle}>{game.title}</Text>
                <Text style={styles.gameMeta}>
                  {gamesPlayedById[game.id]
                    ? `Played ${gamesPlayedById[game.id]} time${gamesPlayedById[game.id] === 1 ? '' : 's'} · `
                    : 'New to you · '}
                  {game.duration} · {game.format.replaceAll('-', ' ')}
                </Text>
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
              Your most-played category is <Text style={styles.categoryBold}>{formatCategoryLabel(categoryHighlight[0])}</Text> ({categoryHighlight[1].gamesPlayed} rounds).
            </Text>
          </View>
        )}

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>Leaderboard</Text>
            <Text style={styles.sectionSubtitle}>Top scores across Play Along.</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/(tabs)/compete')}>
            <Text style={styles.seeAll}>View all</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.leaderboardCard}>
          {leaderboardLoading ? (
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Loading leaderboard"
              style={styles.leaderboardLoading}
            >
              <ActivityIndicator color={COLORS.primaryDark} />
              <Text style={styles.leaderboardLoadingText}>Loading live scores…</Text>
            </View>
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
            <View
              accessibilityRole={leaderboardError ? 'alert' : undefined}
              style={styles.leaderboardEmptyState}
            >
              <View style={styles.leaderboardEmptyIcon}><Trophy size={17} color={COLORS.primaryDark} /></View>
              <View style={styles.leaderboardEmptyCopy}>
                <Text style={styles.leaderboardEmptyTitle}>
                  {leaderboardError ? 'Leaderboard unavailable' : 'Be the first on the board'}
                </Text>
                <Text style={styles.leaderboardEmpty}>
                  {leaderboardError ?? 'Play a round and your score will appear here.'}
                </Text>
                {leaderboardError && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.leaderboardRetry}
                    onPress={retryLeaderboard}
                  >
                    <RefreshCw size={13} color={COLORS.primaryDark} />
                    <Text style={styles.leaderboardRetryText}>Try again</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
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
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmark: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  greeting: { marginTop: 3, color: COLORS.dark, fontSize: 20, lineHeight: 26, fontWeight: '900', flexShrink: 1 },
  streakBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFF5E8', borderWidth: 1, borderColor: '#F8DFBF', borderRadius: 20, paddingHorizontal: 11, paddingVertical: 8 },
  streakText: { color: '#8A4D12', fontSize: 12, fontWeight: '900' },
  accountButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: 18 },
  accountAvatar: { fontSize: 19 },
  questionWarning: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#F0F8F3', borderWidth: 1, borderColor: '#D5EBDD', borderRadius: 14, padding: 12 },
  warningIcon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DFF1E5', borderRadius: 10 },
  warningCopy: { flex: 1, gap: 2 },
  warningTitle: { color: COLORS.greenDark, fontSize: 12, fontWeight: '900' },
  questionWarningText: { color: '#476454', fontSize: 11, lineHeight: 16 },
  heroCard: { overflow: 'hidden', backgroundColor: COLORS.dark, borderWidth: 1, borderRadius: 24, padding: 22, shadowColor: '#171A24', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 7 },
  heroTopline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroTag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.white, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  heroTagText: { color: COLORS.dark, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  levelText: { color: '#C8CBD3', fontSize: 10, fontWeight: '900', letterSpacing: 0.7 },
  heroFeature: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  heroCopy: { flex: 1 },
  heroEyebrow: { color: '#F8C96A', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  heroTitle: { marginTop: 6, color: COLORS.white, fontSize: 28, lineHeight: 34, fontWeight: '900' },
  heroSubtitle: { marginTop: 6, maxWidth: 430, color: '#CDD0D8', fontSize: 13, lineHeight: 19 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 11 },
  heroMetaText: { color: '#C8CBD3', fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  heroMetaDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#747A88', marginHorizontal: 2 },
  heroArtwork: { width: 92, height: 92, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8C96A', borderRadius: 28, transform: [{ rotate: '4deg' }] },
  heroArtworkRing: { position: 'absolute', width: 68, height: 68, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(23,26,36,0.12)' },
  heroEmoji: { fontSize: 45, transform: [{ rotate: '-4deg' }] },
  firstPlayGuide: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 20, padding: SPACING.md, gap: SPACING.sm, ...SHADOWS.sm },
  guideHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  guideTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  guideIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 11 },
  guideTitle: { flex: 1, color: COLORS.dark, fontSize: 14, fontWeight: '900' },
  guideDismiss: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: COLORS.background },
  guideDescription: { color: COLORS.gray, fontSize: 12, lineHeight: 18 },
  guideSteps: { gap: 7, paddingVertical: 2 },
  guideStep: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  guideStepIcon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background, borderRadius: 9 },
  guideStepText: { color: COLORS.dark, fontSize: 12, fontWeight: '700' },
  guideButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: COLORS.primary, borderRadius: 13, marginTop: 2 },
  guideButtonText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  levelTrack: { height: 7, marginTop: 18, backgroundColor: '#343844', borderRadius: 7, overflow: 'hidden' },
  levelFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 7 },
  levelProgress: { marginTop: 7, color: '#C8CBD3', fontSize: 11, fontWeight: '700' },
  primaryButton: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16, backgroundColor: COLORS.primary, borderRadius: 13 },
  primaryButtonText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  sectionTitle: { color: COLORS.dark, fontSize: 19, lineHeight: 24, fontWeight: '900' },
  sectionSubtitle: { marginTop: 3, color: COLORS.gray, fontSize: 12, lineHeight: 17 },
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
  leaderboardLoading: { minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 7 },
  leaderboardLoadingText: { color: COLORS.gray, fontSize: 11 },
  leaderRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  rankBadge: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.borderLight, borderRadius: 8 },
  rankFirst: { backgroundColor: COLORS.primaryLight },
  rankText: { color: COLORS.gray, fontSize: 10, fontWeight: '900' },
  rankFirstText: { color: COLORS.primaryDark },
  leaderName: { flex: 1, color: COLORS.dark, fontSize: 11, fontWeight: '800' },
  leaderScoreWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  leaderScore: { color: COLORS.dark, fontSize: 11, fontWeight: '900' },
  leaderboardEmptyState: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 2 },
  leaderboardEmptyIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 12 },
  leaderboardEmptyCopy: { flex: 1, gap: 2 },
  leaderboardEmptyTitle: { color: COLORS.dark, fontSize: 12, fontWeight: '900' },
  leaderboardEmpty: { color: COLORS.gray, fontSize: 11, lineHeight: 16 },
  leaderboardRetry: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6, paddingVertical: 3 },
  leaderboardRetryText: { color: COLORS.primaryDark, fontSize: 11, fontWeight: '900' },
  footer: { alignItems: 'center', paddingTop: SPACING.md },
  footerText: { color: COLORS.grayLight, fontSize: 8, fontWeight: '900', letterSpacing: 1.5 },
});
