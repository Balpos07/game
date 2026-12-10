import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  SafeAreaView,
  Alert,
} from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import {
  User,
  Award,
  Zap,
  Flame,
  Target,
  LogOut,
  LogIn,
  CheckCircle2,
  Lock,
  Cloud,
  ChevronRight,
  Sparkles,
  X,
  Mail,
  ShieldAlert,
} from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import {
  XP_PER_LEVEL,
  PLAYER_AVATARS,
  type PlayerProgress,
} from '@/lib/playerProgress';
import { TRIVIA_LOCATIONS } from '@/lib/gameContent';
import { useLocalSearchParams, useRouter } from 'expo-router';

export default function ProfileScreen() {
  const router = useRouter();
  const { account } = useLocalSearchParams<{ account?: string }>();
  const { user, loading: authLoading, loginWithEmail, signUpWithEmail, loginWithGoogle, loginAnonymously, logout, error: authError } = useAuth();
  const { progress, setProgress, ready, cloudConnected } = usePlayerProgress(user?.uid ?? null, authLoading);
  const { playClick, playCorrect } = useSoundEffects();
  const isGuest = !user || user.isAnonymous;

  // Auth modal state
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [localAuthError, setLocalAuthError] = useState<string | null>(null);

  const currentLevel = Math.floor(progress.xp / XP_PER_LEVEL) + 1;
  const currentLevelXp = progress.xp % XP_PER_LEVEL;
  const progressRatio = currentLevelXp / XP_PER_LEVEL;
  const unlockedIds = new Set(progress.unlockedAchievementIds);

  // Handle avatar select
  const handleSelectAvatar = (newAvatar: string) => {
    playClick();
    setProgress((prev: PlayerProgress) => ({ ...prev, avatar: newAvatar }));
  };

  // Auth submission
  const handleAuthSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      setLocalAuthError('Please fill in both email and password.');
      return;
    }
    setLocalAuthError(null);
    setAuthSubmitting(true);
    try {
      if (isSignUp) {
        await signUpWithEmail(email, password);
      } else {
        await loginWithEmail(email, password);
      }
      setAuthModalVisible(false);
      setEmail('');
      setPassword('');
      playCorrect();
    } catch (err: unknown) {
      setLocalAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLocalAuthError(null);
    setAuthSubmitting(true);
    try {
      await loginWithGoogle();
      setAuthModalVisible(false);
      playCorrect();
    } catch (err: unknown) {
      setLocalAuthError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleGuestAuth = async () => {
    setLocalAuthError(null);
    setAuthSubmitting(true);
    try {
      await loginAnonymously();
      setAuthModalVisible(false);
      playCorrect();
    } catch (err: unknown) {
      setLocalAuthError(err instanceof Error ? err.message : 'Could not start a guest account.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const openAuthModal = () => {
    setLocalAuthError(null);
    setIsSignUp(!user || user.isAnonymous);
    setAuthModalVisible(true);
  };

  useEffect(() => {
    if (account === '1' && !authLoading) {
      setLocalAuthError(null);
      setIsSignUp(!user || user.isAnonymous);
      setAuthModalVisible(true);
      router.setParams({ account: undefined });
    }
  }, [account, authLoading, router, user?.isAnonymous]);

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          playClick();
          await logout();
        },
      },
    ]);
  };

  const achievements = [
    {
      id: 'first-game',
      title: 'First Round',
      desc: 'Finish your first game',
      icon: '🎯',
      unlocked: unlockedIds.has('first-game') || progress.gamesPlayed >= 1,
    },
    {
      id: 'perfect-round',
      title: 'Perfect Round',
      desc: 'Answer every question in a scored round correctly',
      icon: '🧠',
      unlocked: unlockedIds.has('perfect-round'),
    },
    {
      id: 'streak-master',
      title: 'Streak Master',
      desc: 'Get three correct answers in a row',
      icon: '🔥',
      unlocked: unlockedIds.has('streak-master') || progress.bestStreak >= 3,
    },
    {
      id: 'bible-scholar',
      title: 'Bible Scholar',
      desc: 'Answer ten Bible questions correctly',
      icon: '⭐',
      unlocked: unlockedIds.has('bible-scholar'),
    },
    {
      id: 'quick-thinker',
      title: 'Quick Thinker',
      desc: 'Complete a rapid-fire thinking game',
      icon: '👑',
      unlocked: unlockedIds.has('quick-thinker'),
    },
    {
      id: 'consistency-champion',
      title: 'Consistency Champion',
      desc: 'Play on three consecutive days',
      icon: '🏆',
      unlocked: unlockedIds.has('consistency-champion'),
    },
    {
      id: 'seven-day-streak',
      title: 'Seven-Day Streak',
      desc: 'Play on seven consecutive days',
      icon: '📅',
      unlocked: unlockedIds.has('seven-day-streak'),
    },
    {
      id: 'explorer',
      title: 'Game Explorer',
      desc: 'Try four different games',
      icon: '🧭',
      unlocked: unlockedIds.has('explorer'),
    },
    {
      id: 'challenge-master',
      title: 'Challenge Master',
      desc: 'Complete a friend challenge',
      icon: '⚔️',
      unlocked: unlockedIds.has('challenge-master'),
    },
  ];

  const categoryStats = Object.entries(progress.categoryStats)
    .sort((left, right) => right[1].gamesPlayed - left[1].gamesPlayed);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card Header */}
        <View style={styles.profileHeaderCard}>
          <View style={styles.avatarRow}>
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarBig}>{progress.avatar || '🇳🇬'}</Text>
            </View>

            <View style={styles.userInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.userName} numberOfLines={1}>
                  {user?.displayName || user?.email?.split('@')[0] || (user ? 'Player' : 'Guest Player')}
                </Text>
              </View>
              <Text style={styles.userRole}>
                {user ? (user.isAnonymous ? 'Guest Account' : user.email) : 'Offline Guest'}
              </Text>

              <View style={styles.levelTag}>
                <Award size={14} color={COLORS.primaryDark} />
                <Text style={styles.levelTagText}>Level {currentLevel} Player</Text>
              </View>
            </View>

            {user && !user.isAnonymous ? (
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={handleLogout}
                accessibilityLabel="Sign out"
              >
                <LogOut size={18} color="#EA4335" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.loginSmallBtn}
                onPress={() => {
                  playClick();
                  openAuthModal();
                }}
              >
                {user?.isAnonymous
                  ? <Cloud size={16} color={COLORS.white} />
                  : <LogIn size={16} color={COLORS.white} />}
                <Text style={styles.loginSmallBtnText}>{user?.isAnonymous ? 'Save Progress' : 'Sign In'}</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* XP Progress Bar */}
          <View style={styles.xpSection}>
            <View style={styles.xpLabelRow}>
              <Text style={styles.xpCurrentText}>{progress.xp.toLocaleString()} XP</Text>
              <Text style={styles.xpNextText}>
                {currentLevelXp} / {XP_PER_LEVEL} XP to Level {currentLevel + 1}
              </Text>
            </View>
            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${Math.min(100, Math.max(0, progressRatio * 100))}%` },
                ]}
              />
            </View>
          </View>

          {/* Sync Status Badge */}
          <View style={styles.syncRow}>
            <Cloud size={14} color={cloudConnected ? '#38785A' : '#71717A'} />
            <Text
              style={[
                styles.syncText,
                { color: cloudConnected ? '#38785A' : '#71717A' },
              ]}
            >
              {cloudConnected
                ? 'Synced to Firebase Cloud'
                : user
                ? 'Syncing account progress...'
                : 'Local progress (Sign in to sync across devices)'}
            </Text>
          </View>
        </View>

        {/* Avatar Customization */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose Your Avatar</Text>
          <View style={styles.avatarPickerRow}>
            {PLAYER_AVATARS.map((av) => {
              const isSelected = progress.avatar === av;
              return (
                <TouchableOpacity
                  key={av}
                  style={[
                    styles.avatarChoice,
                    isSelected && styles.avatarChoiceSelected,
                  ]}
                  onPress={() => handleSelectAvatar(av)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.avatarChoiceEmoji}>{av}</Text>
                  {isSelected && (
                    <View style={styles.avatarCheckBadge}>
                      <CheckCircle2 size={12} color="#FFFFFF" />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Stats Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Player Statistics</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <View style={[styles.statIconBadge, { backgroundColor: '#EBF3FE' }]}>
                <Target size={18} color="#3186FF" />
              </View>
              <Text style={styles.statValue}>{progress.gamesPlayed}</Text>
              <Text style={styles.statLabel}>Games Played</Text>
            </View>

            <View style={styles.statBox}>
              <View style={[styles.statIconBadge, { backgroundColor: '#FEF7E0' }]}>
                <Award size={18} color="#FA7B17" />
              </View>
              <Text style={styles.statValue}>{progress.bestAccuracy}%</Text>
              <Text style={styles.statLabel}>Best Accuracy</Text>
            </View>

            <View style={styles.statBox}>
              <View style={[styles.statIconBadge, { backgroundColor: '#FEECEB' }]}>
                <Flame size={18} color="#EA4335" />
              </View>
              <Text style={styles.statValue}>{progress.bestStreak}</Text>
              <Text style={styles.statLabel}>Best Streak</Text>
            </View>

            <View style={styles.statBox}>
              <View style={[styles.statIconBadge, { backgroundColor: '#E6F4EA' }]}>
                <Zap size={18} color="#34A853" />
              </View>
              <Text style={styles.statValue}>{progress.currentDailyStreak}d</Text>
              <Text style={styles.statLabel}>Daily Streak</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Game History & Personal Bests</Text>
          {progress.gameHistory.length > 0 ? (
            <View style={styles.historyList}>
              {progress.gameHistory.slice(0, 5).map((entry, index) => {
                const isPersonalBest = progress.personalBests[entry.gameId] === entry.score;
                return (
                  <View key={`${entry.gameId}-${entry.completedAt}-${index}`} style={styles.historyRow}>
                    <View style={styles.historyCopy}>
                      <Text style={styles.historyTitle}>{entry.title}</Text>
                      <Text style={styles.historyMeta}>
                        {new Date(entry.completedAt).toLocaleDateString()} · {entry.xpEarned} XP
                      </Text>
                    </View>
                    <View style={styles.historyScoreWrap}>
                      <Text style={styles.historyScore}>{entry.score.toLocaleString()}</Text>
                      {isPersonalBest && <Text style={styles.personalBestLabel}>PERSONAL BEST</Text>}
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.historyEmpty}>
              <Text style={styles.historyEmptyText}>Finish a round to start building your game history.</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Category Stats</Text>
          {categoryStats.length > 0 ? (
            <View style={styles.historyList}>
              {categoryStats.slice(0, 6).map(([category, stats]) => (
                <View key={category} style={styles.categoryRow}>
                  <Text style={styles.categoryName}>{category.replaceAll('-', ' ')}</Text>
                  <Text style={styles.categoryMetric}>
                    {stats.totalQuestions > 0
                      ? `${Math.round((stats.correctAnswers / stats.totalQuestions) * 100)}% · `
                      : ''}
                    {stats.gamesPlayed} game{stats.gamesPlayed === 1 ? '' : 's'}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.historyEmpty}>
              <Text style={styles.historyEmptyText}>Category totals will appear after your first game.</Text>
            </View>
          )}
        </View>

        {/* Unlocked Locations */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Trivia World Exploration</Text>
          <View style={styles.locationsList}>
            {TRIVIA_LOCATIONS.map((loc) => {
              const unlocked = currentLevel >= loc.requiredLevel;
              return (
                <View
                  key={loc.id}
                  style={[
                    styles.locationItem,
                    !unlocked && styles.locationItemLocked,
                  ]}
                >
                  <View style={styles.locationIconBox}>
                    <Text style={styles.locationEmoji}>{loc.emoji}</Text>
                  </View>
                  <View style={styles.locationInfo}>
                    <Text style={styles.locationName}>{loc.name}</Text>
                    <Text style={styles.locationDesc} numberOfLines={1}>
                      {loc.description}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.locationStatusPill,
                      unlocked ? styles.statusUnlocked : styles.statusLocked,
                    ]}
                  >
                    {unlocked ? (
                      <Text style={styles.statusUnlockedText}>Unlocked</Text>
                    ) : (
                      <View style={styles.lockedRow}>
                        <Lock size={12} color="#71717A" />
                        <Text style={styles.statusLockedText}>Lvl {loc.requiredLevel}</Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Achievements */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Badges & Achievements</Text>
          <View style={styles.achievementsGrid}>
            {achievements.map((a) => (
              <View
                key={a.id}
                style={[
                  styles.badgeCard,
                  !a.unlocked && styles.badgeCardLocked,
                ]}
              >
                <View style={styles.badgeTopRow}>
                  <Text style={styles.badgeIcon}>{a.icon}</Text>
                  {a.unlocked ? (
                    <View style={styles.unlockedIcon}>
                      <CheckCircle2 size={14} color="#34A853" />
                    </View>
                  ) : (
                    <Lock size={14} color="#A1A1AA" />
                  )}
                </View>
                <Text style={styles.badgeTitle}>{a.title}</Text>
                <Text style={styles.badgeDesc}>{a.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Account Action Banner */}
        {isGuest && (
          <TouchableOpacity
            style={styles.signInBanner}
            onPress={() => {
              playClick();
              openAuthModal();
            }}
            activeOpacity={0.88}
          >
            <View style={styles.signInBannerTextWrap}>
              <Text style={styles.signInBannerTitle}>
                {user?.isAnonymous ? 'Keep your progress safe' : 'Save your high scores'}
              </Text>
              <Text style={styles.signInBannerSub}>
                Create a free account to sync your progress and challenge friends.
              </Text>
            </View>
            <View style={styles.signInBannerBtn}>
              <Text style={styles.signInBannerBtnText}>Create account</Text>
              <ChevronRight size={16} color={COLORS.white} />
            </View>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Auth Modal */}
      <Modal
        visible={authModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAuthModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {isSignUp ? 'Create an Account' : 'Welcome Back'}
              </Text>
              <TouchableOpacity
                onPress={() => setAuthModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <X size={20} color={COLORS.dark} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSub}>
              {isSignUp
                ? 'Create an account to keep your progress, sync across devices, and challenge friends.'
                : 'Sign in with your email to restore your cloud progress.'}
            </Text>

            {(localAuthError || authError) && (
              <View style={styles.errorBox}>
                <ShieldAlert size={16} color="#EA4335" />
                <Text style={styles.errorText}>
                  {localAuthError || authError}
                </Text>
              </View>
            )}

            <View style={styles.formGroup}>
              <Text style={styles.inputLabel}>Email Address</Text>
              <TextInput
                style={styles.textInput}
                placeholder="you@example.com"
                placeholderTextColor="#A1A1AA"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.inputLabel}>Password</Text>
              <TextInput
                style={styles.textInput}
                placeholder="At least 6 characters"
                placeholderTextColor="#A1A1AA"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>

            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleAuthSubmit}
              disabled={authSubmitting}
            >
              {authSubmitting ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.submitBtnText}>
                  {isSignUp ? 'Create Account' : 'Sign In'}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.googleBtn}
              onPress={handleGoogleAuth}
              disabled={authSubmitting}
            >
              <Text style={styles.googleBtnText}>Continue with Google</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.guestBtn}
              onPress={handleGuestAuth}
              disabled={authSubmitting}
            >
              <Text style={styles.guestBtnText}>Continue as Guest</Text>
            </TouchableOpacity>

            <View style={styles.switchAuthRow}>
              <Text style={styles.switchAuthText}>
                {isSignUp ? 'Already have an account?' : "Don't have an account?"}
              </Text>
              <TouchableOpacity onPress={() => setIsSignUp(!isSignUp)}>
                <Text style={styles.switchAuthLink}>
                  {isSignUp ? 'Sign In' : 'Sign Up'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
  },
  profileHeaderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.lg,
    ...SHADOWS.sm,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  avatarContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  avatarBig: {
    fontSize: 34,
  },
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.dark,
  },
  userRole: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 2,
  },
  levelTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
  },
  levelTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  logoutBtn: {
    padding: 8,
    backgroundColor: '#FEECEB',
    borderRadius: 12,
  },
  loginSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  loginSmallBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },
  xpSection: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  xpLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  xpCurrentText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.dark,
  },
  xpNextText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.gray,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.green,
    borderRadius: 4,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  syncText: {
    fontSize: 11,
    fontWeight: '600',
  },
  section: {
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.dark,
    marginBottom: SPACING.sm,
    letterSpacing: -0.2,
  },
  avatarPickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  avatarChoice: {
    position: 'relative',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  avatarChoiceSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  avatarChoiceEmoji: {
    fontSize: 22,
  },
  avatarCheckBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: COLORS.green,
    borderRadius: 8,
    padding: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  statBox: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'flex-start',
    ...SHADOWS.sm,
  },
  statIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.dark,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.gray,
    fontWeight: '600',
    marginTop: 2,
  },
  historyList: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  historyRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  historyCopy: { flex: 1, gap: 4 },
  historyTitle: { color: COLORS.dark, fontSize: 12, fontWeight: '800' },
  historyMeta: { color: COLORS.gray, fontSize: 10 },
  historyScoreWrap: { alignItems: 'flex-end', gap: 3 },
  historyScore: { color: COLORS.dark, fontSize: 14, fontWeight: '900' },
  personalBestLabel: { color: COLORS.greenDark, fontSize: 7, fontWeight: '900', letterSpacing: 0.4 },
  historyEmpty: { backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, padding: SPACING.md },
  historyEmptyText: { color: COLORS.gray, fontSize: 11, lineHeight: 16 },
  categoryRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  categoryName: { flex: 1, color: COLORS.dark, fontSize: 11, fontWeight: '800', textTransform: 'capitalize' },
  categoryMetric: { color: COLORS.gray, fontSize: 10, fontWeight: '700' },
  locationsList: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  locationItemLocked: {
    opacity: 0.6,
  },
  locationIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  locationEmoji: {
    fontSize: 20,
  },
  locationInfo: {
    flex: 1,
  },
  locationName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.dark,
  },
  locationDesc: {
    fontSize: 11,
    color: COLORS.gray,
    marginTop: 2,
  },
  locationStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusUnlocked: {
    backgroundColor: '#E6F4EA',
  },
  statusUnlockedText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#34A853',
  },
  statusLocked: {
    backgroundColor: '#F4F4F5',
  },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  statusLockedText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717A',
  },
  achievementsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  badgeCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  badgeCardLocked: {
    opacity: 0.5,
    backgroundColor: '#FAFAFA',
  },
  badgeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badgeIcon: {
    fontSize: 24,
  },
  unlockedIcon: {
    backgroundColor: '#E6F4EA',
    borderRadius: 10,
    padding: 2,
  },
  badgeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.dark,
    marginBottom: 2,
  },
  badgeDesc: {
    fontSize: 10,
    color: COLORS.gray,
    lineHeight: 14,
  },
  signInBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primaryLight,
    padding: SPACING.md,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F1B5B5',
    marginTop: SPACING.sm,
  },
  signInBannerTextWrap: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  signInBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.dark,
  },
  signInBannerSub: {
    fontSize: 11,
    color: COLORS.primaryDark,
    marginTop: 2,
    lineHeight: 15,
  },
  signInBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  signInBannerBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: SPACING.xl,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.dark,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalSub: {
    fontSize: 13,
    color: COLORS.gray,
    marginBottom: SPACING.md,
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEECEB',
    padding: 10,
    borderRadius: 10,
    marginBottom: SPACING.md,
  },
  errorText: {
    fontSize: 12,
    color: '#EA4335',
    flex: 1,
  },
  formGroup: {
    marginBottom: SPACING.md,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.dark,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.dark,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
    ...SHADOWS.sm,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.white,
  },
  guestBtn: {
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  googleBtn: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    marginTop: SPACING.sm,
  },
  googleBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.dark,
  },
  guestBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.blue,
  },
  switchAuthRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.md,
  },
  switchAuthText: {
    fontSize: 13,
    color: COLORS.gray,
  },
  switchAuthLink: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.dark,
  },
});
