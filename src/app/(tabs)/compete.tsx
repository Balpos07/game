import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Share,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Trophy, Users, Swords, Share2, Sparkles, AlertCircle, Check } from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase';
import { useAuth } from '@/hooks/useAuth';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { createFriendChallenge, joinFriendChallenge } from '@/lib/gameServices';
import { useQuizStore } from '@/store/useQuizStore';
import { useQuestionBank } from '@/hooks/useQuestionBank';
import { useRouter } from 'expo-router';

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

export default function CompeteScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { playClick, playStreak } = useSoundEffects();
  const { startQuiz, setCompetition } = useQuizStore();
  const { questions: questionBank } = useQuestionBank();

  const [activeTab, setActiveTab] = useState<'leaderboard' | 'challenge'>('leaderboard');
  const [period, setPeriod] = useState<Period>('today');
  const [scores, setScores] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Challenge states
  const [joinCode, setJoinCode] = useState('');
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [challengeError, setChallengeError] = useState<string | null>(null);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) {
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
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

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
    if (!user) {
      setChallengeError('Sign in to create a friend challenge.');
      return;
    }
    try {
      playClick();
      setChallengeLoading(true);
      setChallengeError(null);
      // Pick 5 random questions
      const randomFive = [...questionBank].sort(() => 0.5 - Math.random()).slice(0, 5);
      const qIds = randomFive.map(q => q.id);
      const res = await createFriendChallenge(user.uid, qIds, 'mixed');
      setCreatedCode(res.code);
    } catch (err: unknown) {
      setChallengeError(err instanceof Error ? err.message : 'Could not create challenge');
    } finally {
      setChallengeLoading(false);
    }
  };

  const handleShareChallenge = async (code: string) => {
    try {
      await Share.share({
        message: `🔥 Challenge me in DN'V Trivia! Use code: ${code} to play the same 5 questions!`,
      });
    } catch {
      // ignore
    }
  };

  const handleJoinChallenge = async () => {
    if (!joinCode.trim()) return;
    if (!user) {
      setChallengeError('Sign in to join friend challenges.');
      return;
    }
    try {
      playClick();
      setChallengeLoading(true);
      setChallengeError(null);
      const res = await joinFriendChallenge(user.uid, joinCode.trim());
      const selectedQuestions = questionBank.filter(q => res.questionIds.includes(q.id));
      if (selectedQuestions.length === 0) {
        throw new Error('Challenge questions not found in bank.');
      }
      setCompetition({ challengeId: res.challengeId, shareCode: joinCode.trim().toUpperCase() });
      startQuiz(selectedQuestions);
      router.push('/quiz');
    } catch (err: unknown) {
      setChallengeError(err instanceof Error ? err.message : 'Could not join challenge');
    } finally {
      setChallengeLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Competition &amp; Ranks</Text>
        <View style={styles.tabSwitcher}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'leaderboard' && styles.tabButtonActive]}
            onPress={() => {
              playClick();
              setActiveTab('leaderboard');
            }}
          >
            <Trophy size={16} color={activeTab === 'leaderboard' ? COLORS.dark : COLORS.gray} />
            <Text style={[styles.tabButtonText, activeTab === 'leaderboard' && styles.tabButtonTextActive]}>
              Leaderboard
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'challenge' && styles.tabButtonActive]}
            onPress={() => {
              playClick();
              setActiveTab('challenge');
            }}
          >
            <Swords size={16} color={activeTab === 'challenge' ? COLORS.dark : COLORS.gray} />
            <Text style={[styles.tabButtonText, activeTab === 'challenge' && styles.tabButtonTextActive]}>
              Friend Challenge
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'leaderboard' ? (
          <>
            {/* Period Selector */}
            <View style={styles.periodRow}>
              {(['today', 'week', 'month', 'all'] as const).map(p => (
                <TouchableOpacity
                  key={p}
                  style={[styles.periodPill, period === p && styles.periodPillActive]}
                  onPress={() => {
                    playClick();
                    setPeriod(p);
                  }}
                >
                  <Text style={[styles.periodText, period === p && styles.periodTextActive]}>
                    {p === 'today' ? 'Today' : p === 'week' ? 'Week' : p === 'month' ? 'Month' : 'All-Time'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {loading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={COLORS.primaryDark} />
                <Text style={styles.loadingText}>Loading top trivia players...</Text>
              </View>
            ) : filteredScores.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>🏆</Text>
                <Text style={styles.emptyTitle}>Be the First on the Board</Text>
                <Text style={styles.emptySubtitle}>Play a trivia round to claim the #1 spot!</Text>
                <TouchableOpacity
                  style={styles.playNowBtn}
                  onPress={() => router.push('/(tabs)/')}
                >
                  <Text style={styles.playNowBtnText}>Play Now</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* Podium Top 3 */}
                <View style={styles.podiumContainer}>
                  {/* 2nd Place */}
                  {topThree[1] && (
                    <View style={[styles.podiumColumn, styles.podiumSecond]}>
                      <Text style={styles.podiumMedal}>🥈</Text>
                      <View style={[styles.podiumAvatarBox, { borderColor: '#94A3B8' }]}>
                        <Text style={styles.podiumAvatarText}>🥈</Text>
                      </View>
                      <Text style={styles.podiumName} numberOfLines={1}>
                        {topThree[1].name}
                      </Text>
                      <Text style={styles.podiumScore}>{topThree[1].score} pts</Text>
                      <View style={[styles.podiumPedestal, { height: 70, backgroundColor: '#E2E8F0' }]}>
                        <Text style={styles.podiumRankNum}>2</Text>
                      </View>
                    </View>
                  )}

                  {/* 1st Place */}
                  {topThree[0] && (
                    <View style={[styles.podiumColumn, styles.podiumFirst]}>
                      <Text style={styles.podiumMedal}>👑</Text>
                      <View style={[styles.podiumAvatarBox, { borderColor: COLORS.primaryDark }]}>
                        <Text style={styles.podiumAvatarText}>🥇</Text>
                      </View>
                      <Text style={[styles.podiumName, { fontWeight: '900' }]} numberOfLines={1}>
                        {topThree[0].name}
                      </Text>
                      <Text style={[styles.podiumScore, { color: '#B38600' }]}>{topThree[0].score} pts</Text>
                      <View style={[styles.podiumPedestal, { height: 95, backgroundColor: COLORS.primary }]}>
                        <Text style={[styles.podiumRankNum, { color: COLORS.dark }]}>1</Text>
                      </View>
                    </View>
                  )}

                  {/* 3rd Place */}
                  {topThree[2] && (
                    <View style={[styles.podiumColumn, styles.podiumThird]}>
                      <Text style={styles.podiumMedal}>🥉</Text>
                      <View style={[styles.podiumAvatarBox, { borderColor: '#CD7F32' }]}>
                        <Text style={styles.podiumAvatarText}>🥉</Text>
                      </View>
                      <Text style={styles.podiumName} numberOfLines={1}>
                        {topThree[2].name}
                      </Text>
                      <Text style={styles.podiumScore}>{topThree[2].score} pts</Text>
                      <View style={[styles.podiumPedestal, { height: 50, backgroundColor: '#FED7AA' }]}>
                        <Text style={styles.podiumRankNum}>3</Text>
                      </View>
                    </View>
                  )}
                </View>

                {/* Remaining List */}
                <View style={styles.listCard}>
                  {restScores.map((entry, idx) => (
                    <View key={entry.id} style={styles.listRow}>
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
                      <Text style={styles.listScore}>{entry.score} pts</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </>
        ) : (
          /* Friend Challenge Tab */
          <View style={styles.challengeContainer}>
            {/* Create Challenge */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Swords size={20} color="#FA7B17" />
                <Text style={styles.cardTitle}>Create a Friend Challenge</Text>
              </View>
              <Text style={styles.cardDesc}>
                Pick a 5-question round and challenge friends to beat your high score!
              </Text>

              {createdCode ? (
                <View style={styles.codeSuccessBox}>
                  <Text style={styles.codeLabel}>YOUR CHALLENGE CODE</Text>
                  <Text style={styles.codeText}>{createdCode}</Text>
                  <TouchableOpacity
                    style={styles.shareCodeBtn}
                    onPress={() => handleShareChallenge(createdCode)}
                  >
                    <Share2 size={16} color="#FFFFFF" />
                    <Text style={styles.shareCodeBtnText}>Share Code with Friends</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.createBtn}
                  onPress={handleCreateChallenge}
                  disabled={challengeLoading}
                >
                  {challengeLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Sparkles size={16} color="#FFFFFF" />
                      <Text style={styles.createBtnText}>Generate Challenge Code</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>

            {/* Join Challenge */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Users size={20} color={COLORS.blue} />
                <Text style={styles.cardTitle}>Join a Friend Challenge</Text>
              </View>
              <Text style={styles.cardDesc}>
                Enter the code given by your friend to play their exact 5 trivia questions.
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Enter Challenge Code..."
                placeholderTextColor="#94A3B8"
                value={joinCode}
                onChangeText={setJoinCode}
                autoCapitalize="characters"
              />

              {challengeError && (
                <View style={styles.errorBox}>
                  <AlertCircle size={14} color={COLORS.red} />
                  <Text style={styles.errorText}>{challengeError}</Text>
                </View>
              )}

              <TouchableOpacity
                style={[styles.joinBtn, !joinCode.trim() && { opacity: 0.5 }]}
                onPress={handleJoinChallenge}
                disabled={challengeLoading || !joinCode.trim()}
              >
                {challengeLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.joinBtnText}>Join &amp; Start Challenge</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.sm,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.dark,
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: 14,
    padding: 3,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 11,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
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
    padding: SPACING.lg,
    gap: SPACING.lg,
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
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 12,
  },
  periodPillActive: {
    backgroundColor: COLORS.primary,
  },
  periodText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.gray,
  },
  periodTextActive: {
    color: COLORS.dark,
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
    color: COLORS.dark,
  },
  podiumContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  podiumColumn: {
    flex: 1,
    alignItems: 'center',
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
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    ...SHADOWS.sm,
  },
  podiumAvatarText: {
    fontSize: 20,
  },
  podiumName: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.dark,
    maxWidth: 90,
    textAlign: 'center',
  },
  podiumScore: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.gray,
    marginBottom: 8,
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
    fontSize: 18,
    fontWeight: '900',
    color: '#64748B',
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
    borderBottomColor: '#F1F5F9',
    gap: SPACING.md,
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
    fontWeight: '800',
    color: COLORS.blue,
  },
  challengeContainer: {
    gap: SPACING.lg,
  },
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
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.dark,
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
    borderColor: '#F0D060',
  },
  codeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#8A6D00',
    letterSpacing: 1,
  },
  codeText: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.dark,
    letterSpacing: 4,
  },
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
  joinBtn: {
    backgroundColor: COLORS.blue,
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
