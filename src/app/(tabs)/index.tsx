import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { COLORS, LAYOUT, SHADOWS, SPACING, TABULAR_NUMS } from '@/constants/theme';
import { FadeInView } from '@/components/FadeInView';
import { GameButton, GameIcon, getGameIconSpec, LeaderboardSkeleton, SunburstRays, TrophyBadge } from '@/components/ui';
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
  const { width } = useWindowDimensions();
  const isCompact = width < 420;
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
    .slice(0, 4);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[styles.content, isCompact && styles.contentCompact]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.topRow, isCompact && styles.topRowCompact]}>
          <Image
            source={require('../../../assets/TOR.png')}
            style={[styles.brandImage, isCompact && styles.brandImageCompact]}
            accessibilityLabel="The Unpacking with Ayomiposi Balogun logo"
          />
          <View style={styles.brandCopy}>
            <Text style={styles.wordmark}>THE UNPACKING</Text>
            <Text style={[styles.greeting, isCompact && styles.greetingCompact]} numberOfLines={1}>
              {user?.displayName ? `Hi, ${user.displayName.split(' ')[0]}` : 'Ready to play?'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <View
              accessibilityLabel={`${progress.currentDailyStreak} day daily streak`}
              style={[styles.streakBadge, isCompact && styles.streakBadgeCompact]}
            >
              <Flame size={15} color={COLORS.orange} fill={COLORS.orangeLight} />
              <Text style={styles.streakText}>
                {isCompact
                  ? `${progress.currentDailyStreak}d`
                  : `${progress.currentDailyStreak} day${progress.currentDailyStreak === 1 ? '' : 's'}`}
              </Text>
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
          <View style={styles.heroStack}>
            <View style={styles.heroCardBack} pointerEvents="none" />
            <View style={[styles.heroCard, isCompact && styles.heroCardCompact]}>
              <SunburstRays size={220} color="rgba(255,255,255,0.05)" rays={14} style={styles.heroRays} />
              <View style={styles.heroGlow} pointerEvents="none" />
              <View style={styles.heroTopline}>
                <View style={styles.heroTag}>
                  <View style={styles.heroTagDot} />
                  <Text style={styles.heroTagText}>TODAY'S PICK</Text>
                </View>
                <View style={styles.levelBadge}>
                  <Text style={styles.levelText}>LEVEL {level}</Text>
                </View>
              </View>
              <View style={[styles.heroFeature, isCompact && styles.heroFeatureCompact]}>
                <View style={styles.heroCopy}>
                  <Text style={styles.heroEyebrow}>A FRESH CHALLENGE</Text>
                  <Text style={[styles.heroTitle, isCompact && styles.heroTitleCompact]}>{dailyGame.title}</Text>
                  <Text style={styles.heroSubtitle} numberOfLines={2}>{dailyGame.description}</Text>
                  <View style={styles.heroMeta}>
                    <Clock3 size={13} color={COLORS.darkMuted} />
                    <Text style={styles.heroMetaText}>{dailyGame.duration}</Text>
                    <View style={styles.heroMetaDot} />
                    <Text style={styles.heroMetaText}>{dailyGame.format.replaceAll('-', ' ')}</Text>
                  </View>
                </View>
                <View style={[styles.heroArtwork, isCompact && styles.heroArtworkCompact]}>
                  <View style={[styles.heroArtworkRing, isCompact && styles.heroArtworkRingCompact]} />
                  <GameIcon
                    id={dailyGame.id}
                    size={isCompact ? 56 : 68}
                    iconSize={isCompact ? 28 : 34}
                    inverted
                    style={styles.heroVectorTile}
                  />
                </View>
              </View>
              <View style={styles.heroProgressWrap}>
                <View style={styles.heroProgressRow}>
                  <Text style={styles.levelProgressLabel}>XP Progress</Text>
                  <Text
                    accessibilityRole="progressbar"
                    accessibilityLabel={`Level ${level} progress`}
                    accessibilityValue={{ min: 0, max: XP_PER_LEVEL, now: levelXp }}
                    style={styles.levelProgress}
                  >
                    {levelXp} / {XP_PER_LEVEL} to Lv {level + 1}
                  </Text>
                </View>
                <View style={styles.levelTrack}>
                  <View style={[styles.levelFill, { width: `${Math.max(4, Math.min(100, (levelXp / XP_PER_LEVEL) * 100))}%` }]} />
                </View>
              </View>
              <GameButton
                label="Play today’s pick"
                variant="primary"
                haptic={false}
                style={styles.heroButton}
                leftIcon={<Play size={16} color={COLORS.white} fill={COLORS.white} />}
                rightIcon={<ChevronRight size={17} color={COLORS.white} />}
                onPress={() => playGame(dailyGame.id)}
              />
            </View>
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
          <View style={styles.sectionHeadingCopy}>
            <Text style={styles.sectionTitle}>Picked for you</Text>
            <Text style={styles.sectionSubtitle}>Games you’ve played least, so there’s always something new.</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" style={styles.seeAllButton} onPress={() => router.push('/(tabs)/games')}>
            <Text style={styles.seeAll}>See all</Text>
            <ChevronRight size={14} color={COLORS.blueDark} />
          </TouchableOpacity>
        </View>
        <View style={styles.gameGrid}>
          {suggestedGames.map(game => {
            const spec = getGameIconSpec(game.id);
            const playedCount = gamesPlayedById[game.id] ?? 0;
            return (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Play ${game.title}`}
                activeOpacity={0.82}
                key={game.id}
                style={styles.gameTile}
                onPress={() => playGame(game.id)}
              >
                <View style={styles.gameTileTop}>
                  <GameIcon id={game.id} size={42} />
                  <View style={styles.gameArrowWrap}>
                    <ArrowUpRight size={15} color={spec.tone.fg} />
                  </View>
                </View>
                <Text style={styles.gameTitle} numberOfLines={2}>{game.title}</Text>
                <Text style={styles.gameMeta} numberOfLines={1}>
                  {playedCount ? `${playedCount}x played` : 'New'} · {game.duration}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.sectionHeading}>
          <View style={styles.sectionHeadingCopy}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Text style={styles.sectionSubtitle}>Your latest rounds and personal bests.</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" style={styles.seeAllButton} onPress={() => router.push('/(tabs)/profile')}>
            <Text style={styles.seeAll}>Profile</Text>
            <ChevronRight size={14} color={COLORS.blueDark} />
          </TouchableOpacity>
        </View>
        {recentGame ? (
          <View style={styles.recentCard}>
            <View style={styles.recentIcon}><Clock3 size={18} color={COLORS.blueDark} /></View>
            <View style={styles.recentCopy}>
              <Text style={styles.recentTitle} numberOfLines={1}>{recentGame.title}</Text>
              <Text style={styles.recentMeta}>{formatRelativeDate(recentGame.completedAt)} · +{recentGame.xpEarned} XP</Text>
            </View>
            <View style={styles.recentScoreWrap}>
              <Text style={styles.recentScore}>{recentGame.score.toLocaleString()}</Text>
              <Text style={styles.recentBest}>BEST {(progress.personalBests[recentGame.gameId] ?? recentGame.score).toLocaleString()}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <Gamepad2 size={18} color={COLORS.gray} />
            </View>
            <Text style={styles.emptyText}>Your first round will show up here.</Text>
          </View>
        )}
        {categoryHighlight && (
          <View style={styles.categoryLine}>
            <BookOpen size={15} color={COLORS.purple} />
            <Text style={styles.categoryText}>
              Most-played category: <Text style={styles.categoryBold}>{formatCategoryLabel(categoryHighlight[0])}</Text> ({categoryHighlight[1].gamesPlayed} rounds)
            </Text>
          </View>
        )}

        <View style={styles.sectionHeading}>
          <View style={styles.sectionHeadingCopy}>
            <Text style={styles.sectionTitle}>Leaderboard</Text>
            <Text style={styles.sectionSubtitle}>Top scores across Play Along.</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" style={styles.seeAllButton} onPress={() => router.push('/(tabs)/compete')}>
            <Text style={styles.seeAll}>View all</Text>
            <ChevronRight size={14} color={COLORS.blueDark} />
          </TouchableOpacity>
        </View>
        <View style={styles.leaderboardCard}>
          {leaderboardLoading ? (
            <LeaderboardSkeleton rows={3} />
          ) : leaders.length > 0 ? leaders.map((leader, index) => (
            <View key={leader.id} style={[styles.leaderRow, index < leaders.length - 1 && styles.leaderRowDivider]}>
              {index < 3 ? (
                <TrophyBadge rank={(index + 1) as 1 | 2 | 3} size={30} />
              ) : (
                <View style={styles.rankBadge}>
                  <Text style={styles.rankText}>{index + 1}</Text>
                </View>
              )}
              <Text style={styles.leaderName} numberOfLines={1}>{leader.name}</Text>
              <View style={styles.leaderScoreWrap}>
                <Trophy size={13} color={index === 0 ? COLORS.goldDark : COLORS.primaryDark} />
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
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32, gap: 18 },
  contentCompact: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, gap: 15 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 2 },
  topRowCompact: { gap: 10 },
  brandImage: { width: 48, height: 48, borderRadius: 13 },
  brandImageCompact: { width: 42, height: 42, borderRadius: 12 },
  brandCopy: { flex: 1, minWidth: 0 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 0 },
  wordmark: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '700', letterSpacing: 1.4 },
  greeting: { marginTop: 1, color: COLORS.dark, fontSize: 19, lineHeight: 24, fontWeight: '700', flexShrink: 1 },
  greetingCompact: { fontSize: 17, lineHeight: 22 },
  streakBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.orangeLight, borderWidth: 1, borderColor: COLORS.orangeBorder, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 },
  streakBadgeCompact: { paddingHorizontal: 9, paddingVertical: 6, gap: 4 },
  streakText: { color: '#8A4D12', fontSize: 12, fontWeight: '700' },
  accountButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 20, ...SHADOWS.sm },
  accountAvatar: { fontSize: 20 },
  questionWarning: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: COLORS.greenLight, borderWidth: 1, borderColor: COLORS.greenBorder, borderRadius: 16, padding: 13 },
  warningIcon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderRadius: 10 },
  warningCopy: { flex: 1, gap: 2 },
  warningTitle: { color: COLORS.greenDark, fontSize: 12, fontWeight: '700' },
  questionWarningText: { color: '#3E5E4B', fontSize: 11, lineHeight: 16 },
  heroStack: { position: 'relative', paddingBottom: 6 },
  heroCardBack: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 0,
    height: 36,
    borderRadius: 20,
    backgroundColor: '#2B3144',
    borderWidth: 1,
    borderColor: '#1E2230',
  },
  heroCard: { overflow: 'hidden', position: 'relative', backgroundColor: COLORS.dark, borderWidth: 1, borderBottomWidth: 4, borderColor: COLORS.darkBorder, borderBottomColor: '#0B0D14', borderRadius: 24, padding: 22, ...SHADOWS.lg },
  heroCardCompact: { padding: 18, borderRadius: 22 },
  heroGlow: { position: 'absolute', top: -60, right: -40, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(201, 42, 55, 0.22)' },
  heroRays: { top: -50, right: -50 },
  heroTopline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroTag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  heroTagDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  heroTagText: { color: COLORS.dark, fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  levelBadge: { backgroundColor: COLORS.darkSurface, borderWidth: 1, borderColor: COLORS.darkBorder, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  levelText: { color: '#DCE1EC', fontSize: 11, fontWeight: '700', letterSpacing: 0.6, ...TABULAR_NUMS },
  heroFeature: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 18 },
  heroFeatureCompact: { gap: 12, marginTop: 15 },
  heroCopy: { flex: 1, minWidth: 0 },
  heroEyebrow: { color: COLORS.gold, fontSize: 11, fontWeight: '700', letterSpacing: 1.1 },
  heroTitle: { marginTop: 5, color: COLORS.white, fontSize: 27, lineHeight: 33, fontWeight: '700', letterSpacing: -0.4 },
  heroTitleCompact: { fontSize: 23, lineHeight: 28 },
  heroSubtitle: { marginTop: 6, maxWidth: 420, color: '#CBD1DF', fontSize: 13, lineHeight: 19 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  heroMetaText: { color: COLORS.darkMuted, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  heroMetaDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#5F677D', marginHorizontal: 2 },
  heroArtwork: { width: 88, height: 88, flexShrink: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.gold, borderRadius: 26, borderWidth: 1, borderBottomWidth: 4, borderColor: '#DDA028', borderBottomColor: '#B57B12', transform: [{ rotate: '4deg' }], ...SHADOWS.md },
  heroArtworkCompact: { width: 72, height: 72, borderRadius: 22 },
  heroArtworkRing: { position: 'absolute', width: 76, height: 76, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(22,25,35,0.1)' },
  heroArtworkRingCompact: { width: 60, height: 60, borderRadius: 18 },
  heroVectorTile: { transform: [{ rotate: '-4deg' }] },
  heroProgressWrap: { marginTop: 20, gap: 7, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', borderRadius: 14, paddingHorizontal: 13, paddingVertical: 11 },
  heroProgressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  levelProgressLabel: { color: '#CBD1DF', fontSize: 12, fontWeight: '600' },
  levelProgress: { color: COLORS.white, fontSize: 12, fontWeight: '700', ...TABULAR_NUMS },
  levelTrack: { height: 8, backgroundColor: '#2E3446', borderRadius: 999, overflow: 'hidden' },
  levelFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 999 },
  heroButton: { marginTop: 14 },
  firstPlayGuide: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 20, padding: SPACING.lg, gap: SPACING.md, ...SHADOWS.sm },
  guideHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  guideTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  guideIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 11 },
  guideTitle: { flex: 1, color: COLORS.dark, fontSize: 15, fontWeight: '700' },
  guideDismiss: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: COLORS.background },
  guideDescription: { color: COLORS.gray, fontSize: 13, lineHeight: 19 },
  guideSteps: { gap: 8, paddingVertical: 2 },
  guideStep: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  guideStepIcon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background, borderRadius: 10 },
  guideStepText: { color: COLORS.dark, fontSize: 13, fontWeight: '600' },
  guideButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: COLORS.dark, borderRadius: 13, marginTop: 2 },
  guideButtonText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  sectionHeading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 4 },
  sectionHeadingCopy: { flex: 1, minWidth: 0 },
  sectionTitle: { color: COLORS.dark, fontSize: 19, lineHeight: 24, fontWeight: '700', letterSpacing: -0.2 },
  sectionSubtitle: { marginTop: 2, color: COLORS.gray, fontSize: 12, lineHeight: 17 },
  seeAllButton: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4, flexShrink: 0 },
  seeAll: { color: COLORS.blueDark, fontSize: 12, fontWeight: '700' },
  gameGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 },
  gameTile: {
    width: '48.5%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderBottomWidth: 3,
    borderColor: COLORS.border,
    borderBottomColor: COLORS.borderDark,
    borderRadius: 18,
    padding: 13,
    gap: 8,
    ...SHADOWS.sm,
  },
  gameTileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gameTitle: { color: COLORS.dark, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  gameMeta: { color: COLORS.gray, fontSize: 11, textTransform: 'capitalize' },
  gameArrowWrap: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  recentCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderBottomWidth: 3, borderColor: COLORS.border, borderBottomColor: COLORS.borderDark, borderRadius: 18, padding: 15, ...SHADOWS.sm },
  recentIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.blueLight, borderRadius: 13 },
  recentCopy: { flex: 1, minWidth: 0, gap: 3 },
  recentTitle: { color: COLORS.dark, fontSize: 14, fontWeight: '700' },
  recentMeta: { color: COLORS.gray, fontSize: 12 },
  recentScoreWrap: { alignItems: 'flex-end', gap: 2, flexShrink: 0 },
  recentScore: { color: COLORS.dark, fontSize: 18, fontWeight: '700', ...TABULAR_NUMS },
  recentBest: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '700', letterSpacing: 0.4, ...TABULAR_NUMS },
  emptyCard: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderStyle: 'dashed', borderRadius: 16, paddingHorizontal: SPACING.lg },
  emptyIconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  emptyText: { flex: 1, color: COLORS.gray, fontSize: 12, fontWeight: '500' },
  categoryLine: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  categoryText: { flex: 1, color: COLORS.gray, fontSize: 12, lineHeight: 17 },
  categoryBold: { color: COLORS.dark, fontWeight: '700' },
  leaderboardCard: { minHeight: 78, justifyContent: 'center', backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 8, ...SHADOWS.sm },
  leaderboardLoading: { minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 7 },
  leaderboardLoadingText: { color: COLORS.gray, fontSize: 12 },
  leaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  leaderRowDivider: { borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  rankBadge: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.borderLight, borderRadius: 9 },
  rankFirst: { backgroundColor: COLORS.goldLight, borderWidth: 1, borderColor: '#F3DC9A' },
  rankSecond: { backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D6DDE8' },
  rankThird: { backgroundColor: COLORS.orangeLight, borderWidth: 1, borderColor: COLORS.orangeBorder },
  rankText: { color: COLORS.gray, fontSize: 12, fontWeight: '700' },
  rankFirstText: { color: COLORS.goldDark },
  rankSecondText: { color: '#475569' },
  rankThirdText: { color: COLORS.orange },
  leaderName: { flex: 1, color: COLORS.dark, fontSize: 14, fontWeight: '600' },
  leaderScoreWrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  leaderScore: { color: COLORS.dark, fontSize: 13, fontWeight: '700', ...TABULAR_NUMS },
  leaderboardEmptyState: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  leaderboardEmptyIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primaryLight, borderRadius: 13 },
  leaderboardEmptyCopy: { flex: 1, gap: 2 },
  leaderboardEmptyTitle: { color: COLORS.dark, fontSize: 13, fontWeight: '700' },
  leaderboardEmpty: { color: COLORS.gray, fontSize: 12, lineHeight: 17 },
  leaderboardRetry: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6, paddingVertical: 3 },
  leaderboardRetryText: { color: COLORS.primaryDark, fontSize: 12, fontWeight: '700' },
  footer: { alignItems: 'center', paddingTop: 12, paddingBottom: 4 },
  footerText: { color: COLORS.grayLight, fontSize: 10, fontWeight: '700', letterSpacing: 2 },
});
