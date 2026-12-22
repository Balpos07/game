import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '@/components/AppText';
import { Trophy, Users, Swords, Share2, AlertCircle, RefreshCw, RotateCcw, Play } from 'lucide-react-native';
import { COLORS, LAYOUT, SHADOWS, SPACING, TABULAR_NUMS } from '@/constants/theme';
import { GameIcon, LeaderboardSkeleton, TrophyBadge } from '@/components/ui';
import { collection, onSnapshot } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';
import { useAuth } from '@/hooks/useAuth';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useQuizStore } from '@/store/useQuizStore';
import { useQuestionBank } from '@/hooks/useQuestionBank';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { GAME_CATALOG } from '@/data/games';
import { BIBLE_LETTER_PROMPTS } from '@/data/bible-az';
import { BIBLE_BLUFF_PROMPTS } from '@/data/bible-or-bluff';
import { BIBLICAL_STATEMENTS } from '@/data/is-it-biblical';
import { SCRIPTURE_COMPLETIONS } from '@/data/complete-scripture';
import { DEBATE_PROMPTS, EXPLAIN_TOPICS, NO_YES_NO_PROMPTS, WHAT_WOULD_YOU_DO_PROMPTS } from '@/data/reflection-games';
import { WHO_AM_I_CHARACTERS } from '@/data/who-am-i';
import { COMMUNITY_GAME_PROMPTS } from '@/data/community-games';
import {
  CHALLENGE_GAME_IDS,
  createFriendChallenge,
  getRecentFriendChallenges,
  joinFriendChallenge,
  type ChallengeGameId,
  type RecentFriendChallenge,
} from '@/lib/gameServices';

type LeaderboardEntry = {
  id: string;
  name: string;
  score: number;
  date: number;
  correctAnswers?: number;
  totalQuestions?: number;
  uid?: string;
  avatar?: string;
};

type Period = 'today' | 'week' | 'month' | 'all';
type CreatedChallenge = Awaited<ReturnType<typeof createFriendChallenge>>;

function chooseChallengeItems(gameId: ChallengeGameId, questionBank: { id: string }[]) {
  const promptIds: Record<Exclude<ChallengeGameId, 'trivia-sprint'>, string[]> = {
    'who-am-i': WHO_AM_I_CHARACTERS.map(item => item.id),
    'is-it-biblical': BIBLICAL_STATEMENTS.map(item => item.id),
    'bible-or-bluff': BIBLE_BLUFF_PROMPTS.map(item => item.id),
    'bible-a-z': BIBLE_LETTER_PROMPTS.map(item => item.letter),
    'no-yes-or-no': NO_YES_NO_PROMPTS.map(item => item.id),
    'explain-in-30': EXPLAIN_TOPICS.map(item => item.id),
    'complete-scripture': SCRIPTURE_COMPLETIONS.map(item => item.id),
    'what-would-you-do': WHAT_WOULD_YOU_DO_PROMPTS.map(item => item.id),
    'ten-second-debate': DEBATE_PROMPTS.map(item => item.id),
    'quick-fire': COMMUNITY_GAME_PROMPTS['quick-fire'].map(item => item.id),
    'would-you-rather': COMMUNITY_GAME_PROMPTS['would-you-rather'].map(item => item.id),
    'complete-the-statement': COMMUNITY_GAME_PROMPTS['complete-the-statement'].map(item => item.id),
    'fact-or-fiction': COMMUNITY_GAME_PROMPTS['fact-or-fiction'].map(item => item.id),
    'hot-takes': COMMUNITY_GAME_PROMPTS['hot-takes'].map(item => item.id),
    'guess-the-word': COMMUNITY_GAME_PROMPTS['guess-the-word'].map(item => item.id),
    'one-minute-challenge': COMMUNITY_GAME_PROMPTS['one-minute-challenge'].map(item => item.id),
  };
  const sourceIds = gameId === 'trivia-sprint'
    ? questionBank.map(question => question.id)
    : promptIds[gameId];
  const shuffled = [...sourceIds];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  const count = ['no-yes-or-no', 'explain-in-30', 'what-would-you-do', 'ten-second-debate',
    'would-you-rather', 'hot-takes', 'one-minute-challenge'].includes(gameId)
    ? 3
    : 5;
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

export default function CompeteScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 420;
  const isWide = width >= LAYOUT.desktopBreakpoint;
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const { user } = useAuth();
  const { playClick } = useSoundEffects();
  const { startQuiz, setCompetition } = useQuizStore();
  const { questions: questionBank, ready: questionBankReady, error: questionBankError } = useQuestionBank();

  const [activeTab, setActiveTab] = useState<'leaderboard' | 'challenge'>(
    tab === 'challenge' ? 'challenge' : 'leaderboard',
  );
  const [period, setPeriod] = useState<Period>('today');
  const [scores, setScores] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [leaderboardRetry, setLeaderboardRetry] = useState(0);

  // Challenge states
  const [joinCode, setJoinCode] = useState('');
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [challengeErrorTarget, setChallengeErrorTarget] = useState<'create' | 'join' | null>(null);
  const [createdChallenge, setCreatedChallenge] = useState<CreatedChallenge | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<ChallengeGameId>('trivia-sprint');
  const [recentChallenges, setRecentChallenges] = useState<RecentFriendChallenge[]>([]);
  const [recentChallengesLoading, setRecentChallengesLoading] = useState(false);
  const [recentChallengesError, setRecentChallengesError] = useState<string | null>(null);
  const [recentChallengesRetry, setRecentChallengesRetry] = useState(0);
  const challengeGames = CHALLENGE_GAME_IDS
    .map(id => GAME_CATALOG.find(game => game.id === id))
    .filter((game): game is (typeof GAME_CATALOG)[number] => Boolean(game));
  const selectedGame = GAME_CATALOG.find(game => game.id === selectedGameId);
  const requiresAccount = !user || user.isAnonymous;
  const openAccount = () => router.push({ pathname: '/(tabs)/profile', params: { account: '1' } });

  useEffect(() => {
    if (tab === 'challenge') setActiveTab('challenge');
    if (tab === 'leaderboard') setActiveTab('leaderboard');
  }, [tab]);

  useEffect(() => {
    setLoading(true);
    setLeaderboardError(null);
    const db = getFirebaseDb();
    if (!db) {
      setLeaderboardError('The leaderboard is not available right now.');
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      collection(db, 'leaderboard'),
      snapshot => {
        const list: LeaderboardEntry[] = [];
        snapshot.docs.forEach(docSnap => {
          list.push({ id: docSnap.id, ...(docSnap.data() as Omit<LeaderboardEntry, 'id'>) });
        });
        setScores(list);
        setLoading(false);
      },
      error => {
        console.warn('Leaderboard error:', error);
        setLeaderboardError('Could not load leaderboard scores. Check your connection and try again.');
        setLoading(false);
      }
    );

    return () => unsub();
  }, [leaderboardRetry]);

  useEffect(() => {
    const uid = user?.uid;
    if (activeTab !== 'challenge' || !uid || user?.isAnonymous) {
      setRecentChallenges([]);
      setRecentChallengesLoading(false);
      setRecentChallengesError(null);
      return undefined;
    }

    let active = true;
    setRecentChallengesLoading(true);
    setRecentChallengesError(null);
    getRecentFriendChallenges(uid).then(challenges => {
      if (active) setRecentChallenges(challenges);
    }).catch((error: unknown) => {
      console.warn('Could not load recent friend challenges:', error);
      if (active) {
        setRecentChallengesError(error instanceof Error
          ? error.message
          : 'Recent friend challenges could not be loaded.');
      }
    }).finally(() => {
      if (active) setRecentChallengesLoading(false);
    });

    return () => { active = false; };
  }, [activeTab, user?.uid, user?.isAnonymous, recentChallengesRetry]);

  const periodStart = (() => {
    const now = new Date();
    if (period === 'today') return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (period === 'week') return now.getTime() - 7 * 24 * 60 * 60 * 1000;
    if (period === 'month') return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return 0;
  })();

  const filteredScores = scores
    .filter(entry => (entry.date || 0) >= periodStart)
    .sort((a, b) => b.score - a.score || (b.correctAnswers ?? 0) - (a.correctAnswers ?? 0));

  const topThree = filteredScores.slice(0, 3);
  const restScores = filteredScores.slice(3, 25);

  const handleCreateChallenge = async () => {
    if (requiresAccount) {
      openAccount();
      return;
    }
    try {
      playClick();
      setChallengeLoading(true);
      setChallengeError(null);
      setChallengeErrorTarget(null);
      const itemIds = chooseChallengeItems(selectedGameId, questionBank);
      const res = await createFriendChallenge(user.uid, selectedGameId, itemIds);
      setCreatedChallenge(res);
      setRecentChallengesRetry(retry => retry + 1);
    } catch (err: unknown) {
      setChallengeError(err instanceof Error ? err.message : 'Could not create challenge');
      setChallengeErrorTarget('create');
    } finally {
      setChallengeLoading(false);
    }
  };

  const handleRematch = async (challenge: RecentFriendChallenge) => {
    if (requiresAccount) {
      openAccount();
      return;
    }
    try {
      playClick();
      setChallengeLoading(true);
      setChallengeError(null);
      setChallengeErrorTarget(null);
      const rematch = await createFriendChallenge(user.uid, challenge.gameId, challenge.itemIds);
      setSelectedGameId(challenge.gameId);
      setCreatedChallenge(rematch);
      setRecentChallengesRetry(retry => retry + 1);
    } catch (error: unknown) {
      setChallengeError(error instanceof Error ? error.message : 'Could not create a rematch.');
      setChallengeErrorTarget('create');
    } finally {
      setChallengeLoading(false);
    }
  };

  const handleShareChallenge = async (code: string) => {
    try {
      const title = selectedGame?.title ?? 'a game';
      await Share.share({
        message: `Join my ${title} friend challenge in THE UNPACKING: Play Along. Enter code ${code} to play the same prompts.`,
      });
      setChallengeError(null);
      setChallengeErrorTarget(null);
    } catch (error) {
      setChallengeError(error instanceof Error ? error.message : 'Could not share the challenge code.');
      setChallengeErrorTarget('create');
    }
  };

  const playChallenge = (challenge: CreatedChallenge) => {
    if (challenge.gameId === 'trivia-sprint') {
      const questionsById = new Map(questionBank.map(question => [question.id, question]));
      const selectedQuestions = challenge.itemIds
        .map(id => questionsById.get(id))
        .filter((question): question is (typeof questionBank)[number] => Boolean(question));
      if (selectedQuestions.length !== challenge.itemIds.length) {
        setChallengeError('Some trivia prompts for this challenge are not available on this device.');
        setChallengeErrorTarget('create');
        return;
      }
      startQuiz(selectedQuestions);
      setCompetition({ challengeId: challenge.challengeId, shareCode: challenge.code });
      router.push('/quiz');
      return;
    }

    router.push({
      pathname: '/games/[mode]',
      params: {
        mode: challenge.gameId,
        challengeId: challenge.challengeId,
        itemIds: challenge.itemIds.join(','),
      },
    });
  };

  const handleJoinChallenge = async () => {
    if (!joinCode.trim()) return;
    if (requiresAccount) {
      openAccount();
      return;
    }
    try {
      playClick();
      setChallengeLoading(true);
      setChallengeError(null);
      setChallengeErrorTarget(null);
      const code = joinCode.trim().toUpperCase();
      const res = await joinFriendChallenge(user.uid, code);
      if (res.gameId === 'trivia-sprint') {
        const questionsById = new Map(questionBank.map(question => [question.id, question]));
        const selectedQuestions = res.itemIds
          .map(id => questionsById.get(id))
          .filter((question): question is (typeof questionBank)[number] => Boolean(question));
        if (selectedQuestions.length !== res.itemIds.length) {
          throw new Error('Some trivia prompts for this challenge are not available on this device.');
        }
        startQuiz(selectedQuestions);
        setCompetition({ challengeId: res.challengeId, shareCode: code });
        router.push('/quiz');
      } else {
        router.push({
          pathname: '/games/[mode]',
          params: {
            mode: res.gameId,
            challengeId: res.challengeId,
            itemIds: res.itemIds.join(','),
          },
        });
      }
    } catch (err: unknown) {
      setChallengeError(err instanceof Error ? err.message : 'Could not join challenge');
      setChallengeErrorTarget('join');
    } finally {
      setChallengeLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <View style={[styles.header, isCompact && styles.headerCompact, isWide && styles.wideContainer]}>
        <View style={styles.headerIntro}>
          <View style={[styles.headerBadge, isCompact && styles.headerBadgeCompact]}>
            <Trophy size={isCompact ? 19 : 21} color={COLORS.primaryDark} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={styles.headerEyebrow}>PLAY TOGETHER</Text>
            <Text style={[styles.headerTitle, isCompact && styles.headerTitleCompact]}>Competition &amp; Ranks</Text>
            <Text style={styles.headerSubtitle}>Climb the board or challenge a friend.</Text>
          </View>
        </View>
        <View style={styles.tabSwitcher}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ selected: activeTab === 'leaderboard' }}
            style={[styles.tabButton, activeTab === 'leaderboard' && styles.tabButtonActive]}
            onPress={() => {
              playClick();
              setActiveTab('leaderboard');
            }}
          >
            <Trophy size={15} color={activeTab === 'leaderboard' ? COLORS.primaryDark : COLORS.gray} />
            <Text
              numberOfLines={1}
              style={[styles.tabButtonText, activeTab === 'leaderboard' && styles.tabButtonTextActive]}
            >
              Leaderboard
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ selected: activeTab === 'challenge' }}
            style={[styles.tabButton, activeTab === 'challenge' && styles.tabButtonActive]}
            onPress={() => {
              playClick();
              setActiveTab('challenge');
            }}
          >
            <Swords size={15} color={activeTab === 'challenge' ? COLORS.primaryDark : COLORS.gray} />
            <Text
              numberOfLines={1}
              style={[styles.tabButtonText, activeTab === 'challenge' && styles.tabButtonTextActive]}
            >
              {isCompact ? 'Challenges' : 'Friend Challenge'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.scrollContent, isCompact && styles.scrollContentCompact, isWide && styles.wideContainer]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'challenge' && questionBankError && (
          <View accessibilityRole="alert" style={styles.questionBankNotice}>
            <AlertCircle size={16} color={COLORS.blueDark} />
            <Text style={styles.questionBankNoticeText}>
              Online prompts are unavailable. Friend challenges can still use the built-in question pack.
            </Text>
          </View>
        )}
        {activeTab === 'leaderboard' ? (
          <>
            <View style={styles.periodHeader}>
              <View>
                <Text style={styles.periodEyebrow}>RANKINGS</Text>
                <Text style={styles.periodTitle}>Top players</Text>
              </View>
              <View style={[styles.liveBadge, leaderboardError && styles.liveBadgeOffline]}>
                <View style={[styles.liveDot, leaderboardError && styles.liveDotOffline]} />
                <Text style={[styles.liveBadgeText, leaderboardError && styles.liveBadgeTextOffline]}>
                  {leaderboardError ? 'Offline' : 'Live board'}
                </Text>
              </View>
            </View>
            <View style={styles.periodRow}>
              {(['today', 'week', 'month', 'all'] as const).map(p => (
                <TouchableOpacity
                  key={p}
                  accessibilityRole="button"
                  accessibilityState={{ selected: period === p }}
                  accessibilityLabel={`Show ${p} leaderboard`}
                  style={[styles.periodPill, period === p && styles.periodPillActive]}
                  onPress={() => {
                    playClick();
                    setPeriod(p);
                  }}
                >
                  <Text numberOfLines={1} style={[styles.periodText, period === p && styles.periodTextActive]}>
                    {p === 'today' ? 'Today' : p === 'week' ? 'Week' : p === 'month' ? 'Month' : isCompact ? 'All' : 'All-Time'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {loading ? (
              <View style={styles.listCard}>
                <LeaderboardSkeleton rows={6} />
              </View>
            ) : leaderboardError ? (
              <View accessibilityRole="alert" style={styles.emptyCard}>
                <AlertCircle size={28} color={COLORS.red} />
                <Text style={styles.emptyTitle}>Leaderboard unavailable</Text>
                <Text style={styles.emptySubtitle}>{leaderboardError}</Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading the leaderboard"
                  style={styles.playNowBtn}
                  onPress={() => setLeaderboardRetry(count => count + 1)}
                >
                  <Text style={styles.playNowBtnText}>Try Again</Text>
                </TouchableOpacity>
              </View>
            ) : filteredScores.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>🏆</Text>
                <Text style={styles.emptyTitle}>Be the First on the Board</Text>
                <Text style={styles.emptySubtitle}>Play a trivia round to claim the #1 spot!</Text>
                <TouchableOpacity
                  style={styles.playNowBtn}
                  onPress={() => router.push('/(tabs)')}
                >
                  <Text style={styles.playNowBtnText}>Play Now</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.podiumCard}>
                  <View style={styles.podiumHeader}>
                    <View>
                      <Text style={styles.podiumEyebrow}>THE FRONT RUNNERS</Text>
                      <Text style={styles.podiumTitle}>Top three</Text>
                    </View>
                    <View style={styles.podiumHeaderIcon}>
                      <Trophy size={17} color={COLORS.primaryDark} />
                    </View>
                  </View>
                  <View style={styles.podiumContainer}>
                  {/* 2nd Place */}
                  {topThree[1] && (
                    <View style={[styles.podiumColumn, styles.podiumSecond]}>
                      <TrophyBadge rank={2} size={46} />
                      <Text style={[styles.podiumName, styles.podiumNameGap]} numberOfLines={1}>
                        {topThree[1].name}
                      </Text>
                      <Text style={styles.podiumScore}>{topThree[1].score.toLocaleString()} pts</Text>
                      <View style={[styles.podiumPedestal, { height: 70, backgroundColor: '#E6EAF2' }]}>
                        <Text style={styles.podiumRankNum}>2</Text>
                      </View>
                    </View>
                  )}

                  {/* 1st Place */}
                  {topThree[0] && (
                    <View style={[styles.podiumColumn, styles.podiumFirst]}>
                      <TrophyBadge rank={1} size={56} />
                      <Text style={[styles.podiumName, styles.podiumNameFirst, styles.podiumNameGap]} numberOfLines={1}>
                        {topThree[0].name}
                      </Text>
                      <Text style={[styles.podiumScore, { color: COLORS.primaryDark }]}>{topThree[0].score.toLocaleString()} pts</Text>
                      <View style={[styles.podiumPedestal, { height: 96, backgroundColor: COLORS.primary }]}>
                        <Text style={[styles.podiumRankNum, { color: COLORS.white }]}>1</Text>
                      </View>
                    </View>
                  )}

                  {/* 3rd Place */}
                  {topThree[2] && (
                    <View style={[styles.podiumColumn, styles.podiumThird]}>
                      <TrophyBadge rank={3} size={44} />
                      <Text style={[styles.podiumName, styles.podiumNameGap]} numberOfLines={1}>
                        {topThree[2].name}
                      </Text>
                      <Text style={styles.podiumScore}>{topThree[2].score.toLocaleString()} pts</Text>
                      <View style={[styles.podiumPedestal, { height: 52, backgroundColor: '#FCE3C9' }]}>
                        <Text style={[styles.podiumRankNum, { color: '#9A541C' }]}>3</Text>
                      </View>
                    </View>
                  )}
                  </View>
                </View>

                {/* Remaining List */}
                {restScores.length > 0 && (
                <View style={styles.listCard}>
                  {restScores.map((entry, idx) => (
                    <View key={entry.id} style={[styles.listRow, idx === restScores.length - 1 && styles.listRowLast]}>
                      <Text style={styles.rankIndex}>{idx + 4}</Text>
                      <View style={styles.listAvatar}>
                        <Text style={{ fontSize: 18 }}>🇳🇬</Text>
                      </View>
                      <View style={styles.listNameBox}>
                        <Text style={styles.listName} numberOfLines={1}>{entry.name}</Text>
                        <Text style={styles.listDate}>
                          {new Date(entry.date).toLocaleDateString()}
                        </Text>
                      </View>
                      <Text style={styles.listScore}>{entry.score.toLocaleString()} pts</Text>
                    </View>
                  ))}
                </View>
                )}
              </>
            )}
          </>
        ) : (
          /* Friend Challenge Tab */
          <View style={styles.challengeContainer}>
            {requiresAccount && (
              <View style={styles.accountGate}>
                <View style={styles.accountGateIcon}><Users size={18} color={COLORS.primaryDark} /></View>
                <View style={styles.accountGateCopy}>
                  <Text style={styles.accountGateTitle}>Create an account to challenge friends</Text>
                  <Text style={styles.accountGateText}>Your local progress will be kept when you create your account.</Text>
                </View>
                <TouchableOpacity accessibilityRole="button" style={styles.accountGateButton} onPress={openAccount}>
                  <Text style={styles.accountGateButtonText}>Continue</Text>
                </TouchableOpacity>
              </View>
            )}
            {challengeError && (
              <View accessibilityRole="alert" style={styles.errorBox}>
                <AlertCircle size={16} color={COLORS.red} />
                <Text style={styles.errorText}>
                  {challengeErrorTarget === 'join' ? 'Could not join this challenge: ' : 'Challenge update: '}
                  {challengeError}
                </Text>
              </View>
            )}
            {!requiresAccount && (
              <View style={styles.recentChallengesCard}>
                <View style={styles.recentChallengesHeader}>
                  <Text style={styles.recentChallengesTitle}>Recent friend challenges</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Refresh recent friend challenges"
                    style={styles.recentChallengesRetry}
                    onPress={() => setRecentChallengesRetry(retry => retry + 1)}
                    disabled={recentChallengesLoading}
                  >
                    <RefreshCw size={15} color={COLORS.primaryDark} />
                  </TouchableOpacity>
                </View>
                {recentChallengesLoading ? (
                  <View
                    accessibilityRole="progressbar"
                    accessibilityLabel="Loading recent friend challenges"
                    style={styles.recentChallengesStatus}
                  >
                    <ActivityIndicator size="small" color={COLORS.primaryDark} />
                    <Text style={styles.recentChallengesMessage}>Loading your challenge history…</Text>
                  </View>
                ) : recentChallengesError ? (
                  <View accessibilityRole="alert" style={styles.recentChallengesStatus}>
                    <Text style={styles.recentChallengesMessage}>{recentChallengesError}</Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={styles.recentChallengesRetryButton}
                      onPress={() => setRecentChallengesRetry(retry => retry + 1)}
                    >
                      <Text style={styles.recentChallengesRetryText}>Try again</Text>
                    </TouchableOpacity>
                  </View>
                ) : recentChallenges.length === 0 ? (
                  <Text style={styles.recentChallengesMessage}>
                    Your accepted friend challenges and results will appear here.
                  </Text>
                ) : (
                  recentChallenges.map(challenge => {
                    const ownScore = challenge.scores.find(score => score.uid === user?.uid);
                    const opponentScores = challenge.scores.filter(score => score.uid !== user?.uid);
                    const topOpponent = opponentScores[0];
                    const isExpired = challenge.expiresAt <= Date.now();
                    const status = ownScore
                      ? topOpponent ? 'Friend has played' : 'Waiting for a friend'
                      : isExpired ? 'Expired · no score' : 'Ready when you are';
                    const canPlayExistingChallenge = !ownScore && !isExpired;
                    const challengeActionLabel = canPlayExistingChallenge ? 'Play challenge' : 'Rematch';

                    return (
                      <View key={challenge.challengeId} style={styles.recentChallengeRow}>
                        <View style={styles.recentChallengeCopy}>
                          <Text style={styles.recentChallengeTitle}>
                            {GAME_CATALOG.find(game => game.id === challenge.gameId)?.title ?? 'Friend challenge'}
                          </Text>
                          <Text style={styles.recentChallengeMeta}>
                            {new Date(challenge.createdAt).toLocaleDateString()} · {status}
                          </Text>
                          {ownScore && (
                            <Text style={styles.recentChallengeScore}>
                              You {ownScore.score.toLocaleString()} pts
                              {topOpponent ? ` · ${topOpponent.name} ${topOpponent.score.toLocaleString()} pts` : ''}
                            </Text>
                          )}
                        </View>
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`${challengeActionLabel} ${GAME_CATALOG.find(game => game.id === challenge.gameId)?.title ?? 'friend challenge'}`}
                          style={[styles.rematchButton, challengeLoading && styles.disabledAction]}
                          onPress={() => {
                            if (canPlayExistingChallenge) {
                              playChallenge({
                                challengeId: challenge.challengeId,
                                code: challenge.challengeId.toUpperCase(),
                                gameId: challenge.gameId,
                                itemIds: challenge.itemIds,
                                expiresAt: challenge.expiresAt,
                              });
                              return;
                            }
                            void handleRematch(challenge);
                          }}
                          disabled={challengeLoading}
                        >
                          {canPlayExistingChallenge
                            ? <Play size={14} color={COLORS.white} fill={COLORS.white} />
                            : <RotateCcw size={14} color={COLORS.white} />}
                          <Text style={styles.rematchButtonText}>{challengeActionLabel}</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })
                )}
              </View>
            )}
            {/* Create Challenge */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Swords size={20} color="#FA7B17" />
                <Text style={styles.cardTitle}>Create a Friend Challenge</Text>
              </View>
              <Text style={styles.cardDesc}>
                Choose a game and share its code. Your friend enters it below to play the same prompts.
              </Text>

              {createdChallenge ? (
                <View style={styles.codeSuccessBox}>
                  <Text style={styles.createdGameTitle}>
                    {GAME_CATALOG.find(game => game.id === createdChallenge.gameId)?.title ?? 'Friend challenge'}
                  </Text>
                  <Text style={styles.codeLabel}>YOUR CHALLENGE CODE</Text>
                  <Text
                    selectable
                    accessibilityLabel={`Challenge code ${createdChallenge.code.split('').join(' ')}`}
                    style={styles.codeText}
                  >
                    {createdChallenge.code}
                  </Text>
                  <Text style={styles.codeHint}>
                    Share this code with a friend. They can enter it under Join a Friend Challenge. Valid until {new Date(createdChallenge.expiresAt).toLocaleDateString()}.
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.shareCodeBtn}
                    accessibilityHint="Opens the device share menu with the code and instructions"
                    onPress={() => handleShareChallenge(createdChallenge.code)}
                  >
                    <Share2 size={16} color="#FFFFFF" />
                    <Text style={styles.shareCodeBtnText}>Share Code with Friends</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Play the same prompts as your friend"
                    style={styles.playChallengeBtn}
                    onPress={() => playChallenge(createdChallenge)}
                  >
                    <Text style={styles.playChallengeText}>Play the same prompts</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Create another friend challenge"
                    onPress={() => setCreatedChallenge(null)}
                  >
                    <Text style={styles.newChallengeText}>Create another challenge</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <Text style={styles.selectorLabel}>Select a game</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.challengeGamesScroll}
                    contentContainerStyle={styles.challengeGamesRow}
                  >
                    {challengeGames.map(game => (
                      <TouchableOpacity
                        key={game.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${game.title} for the challenge`}
                        accessibilityState={{ selected: selectedGameId === game.id }}
                        style={[styles.gameChoice, selectedGameId === game.id && styles.gameChoiceSelected]}
                        onPress={() => setSelectedGameId(game.id as ChallengeGameId)}
                      >
                        <GameIcon id={game.id} size={36} />
                        <Text style={[styles.gameChoiceText, selectedGameId === game.id && styles.gameChoiceTextSelected]}>
                          {game.title}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                  <Text style={styles.selectedGameDesc}>{selectedGame?.description}</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityState={{ disabled: challengeLoading || (selectedGameId === 'trivia-sprint' && !questionBankReady) }}
                    style={[styles.createBtn, (challengeLoading || (selectedGameId === 'trivia-sprint' && !questionBankReady)) && styles.disabledAction]}
                    onPress={handleCreateChallenge}
                    disabled={challengeLoading || (selectedGameId === 'trivia-sprint' && !questionBankReady)}
                  >
                    {challengeLoading ? (
                      <>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                        <Text style={styles.createBtnText}>Creating challenge…</Text>
                      </>
                    ) : selectedGameId === 'trivia-sprint' && !questionBankReady ? (
                      <>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                        <Text style={styles.createBtnText}>Loading prompts…</Text>
                      </>
                    ) : (
                      <>
                        <Swords size={16} color="#FFFFFF" />
                        <Text style={styles.createBtnText}>Generate Challenge Code</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* Join Challenge */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Users size={20} color={COLORS.blue} />
                <Text style={styles.cardTitle}>Join a Friend Challenge</Text>
              </View>
              <Text style={styles.cardDesc}>
                Enter the 20-character code to play the same game and prompts as your friend.
              </Text>

              <TextInput
                accessibilityLabel="Friend challenge code"
                accessibilityHint="Enter the 20-character code shared by your friend."
                style={styles.input}
                placeholder="Enter challenge code"
                placeholderTextColor="#94A3B8"
                value={joinCode}
                onChangeText={value => {
                  setJoinCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20));
                  setChallengeError(null);
                  setChallengeErrorTarget(null);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={20}
                returnKeyType="go"
                onSubmitEditing={handleJoinChallenge}
              />
              <View style={styles.codeInputMeta}>
                <Text style={styles.codeInputHint}>Use the 20-character code from your friend.</Text>
                <Text style={styles.codeInputCount}>{joinCode.length}/20</Text>
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: challengeLoading || joinCode.length !== 20 }}
                style={[styles.joinBtn, (joinCode.length !== 20 || challengeLoading) && styles.disabledAction]}
                onPress={handleJoinChallenge}
                disabled={challengeLoading || joinCode.length !== 20}
              >
                {challengeLoading ? (
                  <View style={styles.joinLoading}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.joinBtnText}>Joining challenge…</Text>
                  </View>
                ) : (
                  <Text style={styles.joinBtnText}>Join &amp; Start Challenge</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  flex: {
    flex: 1,
  },
  wideContainer: {
    maxWidth: LAYOUT.wideMaxWidth,
  },
  header: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.md,
  },
  headerCompact: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 10,
  },
  headerIntro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  headerBadge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  headerBadgeCompact: {
    width: 42,
    height: 42,
    borderRadius: 14,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  headerEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    color: COLORS.primaryDark,
  },
  headerTitle: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    color: COLORS.dark,
  },
  headerTitleCompact: {
    fontSize: 20,
    lineHeight: 25,
  },
  headerSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.gray,
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#F0F1F4',
    borderRadius: 15,
    padding: 3,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 11,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.gray,
  },
  tabButtonTextActive: {
    color: COLORS.dark,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 32,
    gap: 16,
  },
  scrollContentCompact: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 14,
  },
  periodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  periodEyebrow: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    color: COLORS.gray,
  },
  periodTitle: {
    marginTop: 2,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '900',
    color: COLORS.dark,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: COLORS.greenLight,
  },
  liveBadgeOffline: {
    backgroundColor: COLORS.redLight,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.green,
  },
  liveDotOffline: {
    backgroundColor: COLORS.red,
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.greenDark,
  },
  liveBadgeTextOffline: {
    color: COLORS.redDark,
  },
  periodRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    backgroundColor: COLORS.surface,
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  periodPill: {
    flex: 1,
    minHeight: 40,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },
  periodPillActive: {
    backgroundColor: COLORS.primary,
    ...SHADOWS.sm,
  },
  periodText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.gray,
  },
  periodTextActive: {
    color: COLORS.white,
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: SPACING.md,
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.gray,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.xxl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
  },
  emptyEmoji: {
    fontSize: 44,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.dark,
  },
  emptySubtitle: {
    fontSize: 13,
    color: COLORS.gray,
    textAlign: 'center',
  },
  playNowBtn: {
    marginTop: SPACING.sm,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 14,
  },
  playNowBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.white,
  },
  podiumContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingTop: SPACING.md,
  },
  podiumCard: {
    padding: SPACING.md,
    paddingTop: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 22,
    ...SHADOWS.sm,
  },
  podiumHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  podiumEyebrow: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    color: COLORS.primaryDark,
  },
  podiumTitle: {
    marginTop: 2,
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.dark,
  },
  podiumHeaderIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
  },
  podiumColumn: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 7,
  },
  podiumFirst: {
    zIndex: 2,
  },
  podiumSecond: {
    zIndex: 1,
  },
  podiumThird: {
    zIndex: 1,
  },
  podiumMedal: {
    fontSize: 20,
    marginBottom: 4,
  },
  podiumAvatarBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.background,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    ...SHADOWS.sm,
  },
  podiumAvatarFirst: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.goldLight,
    borderColor: COLORS.gold,
    borderWidth: 2.5,
  },
  podiumAvatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.slate,
  },
  podiumName: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.dark,
    maxWidth: 96,
    textAlign: 'center',
  },
  podiumNameFirst: {
    fontSize: 13,
    fontWeight: '700',
  },
  podiumNameGap: {
    marginTop: 7,
  },
  podiumScore: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.gray,
    marginBottom: 8,
    ...TABULAR_NUMS,
  },
  podiumPedestal: {
    width: '100%',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.sm,
  },
  podiumRankNum: {
    fontSize: 20,
    fontWeight: '700',
    color: '#475569',
  },
  listCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    ...SHADOWS.sm,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: SPACING.md,
  },
  listRowLast: {
    borderBottomWidth: 0,
  },
  rankIndex: {
    width: 24,
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.gray,
    textAlign: 'center',
  },
  listAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listNameBox: {
    flex: 1,
  },
  listName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.dark,
  },
  listDate: {
    fontSize: 11,
    color: COLORS.grayLight,
  },
  listScore: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.blueDark,
    ...TABULAR_NUMS,
  },
  challengeContainer: {
    gap: SPACING.lg,
  },
  questionBankNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    padding: SPACING.md,
    backgroundColor: COLORS.blueLight,
    borderWidth: 1,
    borderColor: '#C9DCF8',
    borderRadius: 14,
  },
  questionBankNoticeText: { flex: 1, color: COLORS.blueDark, fontSize: 11, lineHeight: 16 },
  recentChallengesCard: {
    gap: SPACING.sm,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
  },
  recentChallengesHeader: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  recentChallengesTitle: { flex: 1, color: COLORS.dark, fontSize: 14, fontWeight: '900' },
  recentChallengesRetry: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: COLORS.primaryLight },
  recentChallengesStatus: { alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.md },
  recentChallengesMessage: { color: COLORS.gray, fontSize: 11, lineHeight: 16 },
  recentChallengesRetryButton: { minHeight: 38, justifyContent: 'center', paddingHorizontal: SPACING.md, borderRadius: 10, backgroundColor: COLORS.primaryLight },
  recentChallengesRetryText: { color: COLORS.primaryDark, fontSize: 11, fontWeight: '900' },
  recentChallengeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  recentChallengeCopy: { flex: 1, gap: 3 },
  recentChallengeTitle: { color: COLORS.dark, fontSize: 12, fontWeight: '900' },
  recentChallengeMeta: { color: COLORS.gray, fontSize: 10 },
  recentChallengeScore: { color: COLORS.blueDark, fontSize: 10, fontWeight: '800' },
  rematchButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 11, backgroundColor: COLORS.primary },
  rematchButtonText: { color: COLORS.white, fontSize: 10, fontWeight: '900' },
  accountGate: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 18,
    padding: SPACING.md,
  },
  accountGateIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderRadius: 12, alignSelf: 'flex-start' },
  accountGateCopy: { gap: 3 },
  accountGateTitle: { color: COLORS.dark, fontSize: 14, fontWeight: '700' },
  accountGateText: { color: COLORS.gray, fontSize: 12, lineHeight: 17 },
  accountGateButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: COLORS.primary, borderRadius: 12 },
  accountGateButtonText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
    ...SHADOWS.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.dark,
  },
  cardDesc: {
    fontSize: 13,
    color: COLORS.gray,
    lineHeight: 18,
  },
  selectorLabel: { color: COLORS.dark, fontSize: 13, fontWeight: '800' },
  challengeGamesScroll: { flexGrow: 0, flexShrink: 0 },
  challengeGamesRow: { gap: SPACING.sm, paddingVertical: 4, alignItems: 'center' },
  gameChoice: {
    width: 124,
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: SPACING.sm,
  },
  gameChoiceSelected: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primaryDark },
  gameChoiceEmoji: { fontSize: 21 },
  gameChoiceText: { color: COLORS.dark, fontSize: 11, lineHeight: 14, fontWeight: '800', textAlign: 'center' },
  gameChoiceTextSelected: { color: COLORS.primaryDark },
  selectedGameDesc: { color: COLORS.gray, fontSize: 12, lineHeight: 17 },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.dark,
    minHeight: 48,
    paddingVertical: 14,
    borderRadius: 14,
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  codeSuccessBox: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 16,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: '#F1B5B5',
  },
  codeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
    letterSpacing: 1.1,
  },
  createdGameTitle: { color: COLORS.dark, fontSize: 14, fontWeight: '900' },
  codeText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.dark,
    letterSpacing: 1.4,
    textAlign: 'center',
  },
  codeHint: { color: COLORS.gray, fontSize: 11, lineHeight: 16, textAlign: 'center' },
  shareCodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dark,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  shareCodeBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  playChallengeBtn: {
    width: '100%',
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
  },
  playChallengeText: { color: COLORS.dark, fontSize: 12, fontWeight: '900' },
  newChallengeText: { color: COLORS.blueDark, fontSize: 10, fontWeight: '800', paddingVertical: 4 },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.dark,
  },
  codeInputMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  codeInputHint: { flex: 1, color: COLORS.gray, fontSize: 12, lineHeight: 17 },
  codeInputCount: { color: COLORS.gray, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  disabledAction: { opacity: 0.55 },
  joinLoading: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm },
  joinBtn: {
    backgroundColor: COLORS.blue,
    minHeight: 48,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  joinBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.redLight,
    padding: 10,
    borderRadius: 10,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.red,
    fontWeight: '600',
  },
});
