import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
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
  X,
  Mail,
  ShieldAlert,
  ImagePlus,
  RotateCcw,
  Settings,
} from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING, TABULAR_NUMS } from '@/constants/theme';
import { ConfirmModal, GameIcon, SettingsModal } from '@/components/ui';
import { updateProfile } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { DEFAULT_TRIVIA_QUESTIONS } from '@/data/questions';
import {
  XP_PER_LEVEL,
  PLAYER_AVATARS,
  type GameHistoryEntry,
  type PlayerProgress,
} from '@/lib/playerProgress';
import { TRIVIA_LOCATIONS } from '@/lib/gameContent';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuizStore } from '@/store/useQuizStore';

const PROFILE_AVATAR_STORAGE_KEY = 'trivia-quest-profile-avatar';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width < 420;
  const { account } = useLocalSearchParams<{ account?: string }>();
  const { user, loading: authLoading, loginWithEmail, signUpWithEmail, loginWithGoogle, loginAnonymously, logout, error: authError } = useAuth();
  const { progress, setProgress, ready, cloudConnected, error: progressSyncError, retrySync } = usePlayerProgress(user?.uid ?? null, authLoading);
  const questions = DEFAULT_TRIVIA_QUESTIONS;
  const { startQuiz } = useQuizStore();
  const { playClick, playCorrect } = useSoundEffects();
  const isGuest = !user || user.isAnonymous;

  // Auth modal state
  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [localAuthError, setLocalAuthError] = useState<string | null>(null);
  const [uploadedAvatarUri, setUploadedAvatarUri] = useState<string | null>(null);
  const [avatarPickerVisible, setAvatarPickerVisible] = useState(false);
  const [avatarReady, setAvatarReady] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [historyReviewEntry, setHistoryReviewEntry] = useState<GameHistoryEntry | null>(null);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [signOutConfirmVisible, setSignOutConfirmVisible] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savedDisplayName, setSavedDisplayName] = useState<string | null>(null);

  const currentLevel = Math.floor(progress.xp / XP_PER_LEVEL) + 1;
  const currentLevelXp = progress.xp % XP_PER_LEVEL;
  const progressRatio = currentLevelXp / XP_PER_LEVEL;
  const unlockedIds = new Set(progress.unlockedAchievementIds);
  const reviewQuestions = historyReviewEntry?.missedQuestionIds
    ? questions.filter(question => historyReviewEntry.missedQuestionIds?.includes(question.id))
    : [];
  const unavailableReviewQuestionCount = (historyReviewEntry?.missedQuestionIds?.length ?? 0)
    - reviewQuestions.length;

  const handlePracticeHistoryMisses = () => {
    if (reviewQuestions.length === 0) return;
    startQuiz(reviewQuestions);
    setHistoryReviewEntry(null);
    router.push('/quiz');
  };

  useEffect(() => {
    let isMounted = true;
    AsyncStorage.getItem(PROFILE_AVATAR_STORAGE_KEY)
      .then(savedAvatar => {
        if (isMounted && savedAvatar) setUploadedAvatarUri(savedAvatar);
      })
      .catch((error: unknown) => {
        console.error('Could not load profile photo:', error);
        if (isMounted) setAvatarError('Your saved profile photo could not be loaded.');
      })
      .finally(() => {
        if (isMounted) setAvatarReady(true);
      });

    return () => { isMounted = false; };
  }, []);

  const handleSelectAvatar = async (newAvatar: string) => {
    playClick();
    setAvatarError(null);
    try {
      await AsyncStorage.removeItem(PROFILE_AVATAR_STORAGE_KEY);
      setUploadedAvatarUri(null);
      setProgress((prev: PlayerProgress) => ({ ...prev, avatar: newAvatar }));
      if (user && !user.isAnonymous) {
        void updateProfile({ avatarRef: newAvatar }).catch((err: unknown) => {
          console.warn('Could not sync avatar to backend:', err);
        });
      }
      setAvatarPickerVisible(false);
    } catch (error: unknown) {
      console.error('Could not update profile avatar:', error);
      setAvatarError('Could not update your avatar. Please try again.');
    }
  };

  const handleSaveDisplayName = async () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameError('Enter a display name.');
      return;
    }
    if (trimmed.length > 40) {
      setNameError('Display name must be 40 characters or less.');
      return;
    }
    setSavingName(true);
    setNameError(null);
    try {
      const updated = await updateProfile({ displayName: trimmed });
      setSavedDisplayName(updated.user.displayName);
      setEditingName(false);
      playCorrect();
    } catch (err: unknown) {
      setNameError(err instanceof Error ? err.message : 'Could not update display name.');
    } finally {
      setSavingName(false);
    }
  };

  const handleUploadAvatar = async () => {
    setAvatarError(null);
    setAvatarUploading(true);
    try {
      const selection = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });
      if (selection.canceled) return;

      const asset = selection.assets[0];
      if (!asset?.uri) throw new Error('The selected photo could not be read.');

      const imageContext = ImageManipulator.manipulate(asset.uri, {
        maxWidth: 256,
        maxHeight: 256,
      });
      const imageRef = await imageContext.renderAsync();
      const optimizedImage = await imageRef.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.72,
        base64: true,
      });
      if (!optimizedImage.base64) throw new Error('The selected photo could not be processed.');

      const imageUri = `data:image/jpeg;base64,${optimizedImage.base64}`;
      await AsyncStorage.setItem(PROFILE_AVATAR_STORAGE_KEY, imageUri);
      setUploadedAvatarUri(imageUri);
      setAvatarPickerVisible(false);
      playCorrect();
    } catch (error: unknown) {
      console.error('Could not save profile photo:', error);
      setAvatarError(error instanceof Error ? error.message : 'Could not save your profile photo.');
    } finally {
      setAvatarUploading(false);
    }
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
    playClick();
    setSignOutConfirmVisible(true);
  };

  const confirmLogout = async () => {
    setSignOutConfirmVisible(false);
    playClick();
    await logout();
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
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, isCompact && styles.scrollContentCompact]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeading}>
          <View style={styles.pageHeadingCopy}>
            <Text style={styles.pageEyebrow}>PLAYER DASHBOARD</Text>
            <Text style={styles.pageTitle}>Your profile</Text>
            <Text style={styles.pageSubtitle}>Track your progress, stats and achievements.</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open game settings"
            style={styles.pageHeadingIcon}
            onPress={() => {
              void playClick();
              setSettingsVisible(true);
            }}
          >
            <Settings size={20} color={COLORS.primaryDark} />
          </TouchableOpacity>
        </View>

        <View style={[styles.profileHeaderCard, isCompact && styles.profileHeaderCardCompact]}>
          <View style={styles.avatarRow}>
            <View style={[styles.avatarContainer, isCompact && styles.avatarContainerCompact]}>
              {uploadedAvatarUri ? (
                <Image source={{ uri: uploadedAvatarUri }} style={styles.avatarImage} accessibilityLabel="Uploaded profile photo" />
              ) : (
                <Text style={[styles.avatarBig, isCompact && styles.avatarBigCompact]}>{progress.avatar || '🇳🇬'}</Text>
              )}
            </View>

            <View style={styles.userInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.userName} numberOfLines={1}>
                  {savedDisplayName || user?.displayName || user?.email?.split('@')[0] || (user ? 'Player' : 'Guest Player')}
                </Text>
                {user && !user.isAnonymous && !editingName && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Edit display name"
                    onPress={() => {
                      setNameDraft(savedDisplayName || user.displayName || user.email?.split('@')[0] || '');
                      setNameError(null);
                      setEditingName(true);
                    }}
                    style={styles.editNameBtn}
                  >
                    <Text style={styles.editNameBtnText}>Edit</Text>
                  </TouchableOpacity>
                )}
              </View>
              {editingName && user && !user.isAnonymous && (
                <View style={styles.editNameRow}>
                  <TextInput
                    accessibilityLabel="Display name"
                    value={nameDraft}
                    onChangeText={setNameDraft}
                    maxLength={40}
                    placeholder="Your display name"
                    placeholderTextColor={COLORS.grayLight}
                    style={styles.editNameInput}
                    returnKeyType="done"
                    onSubmitEditing={() => { void handleSaveDisplayName(); }}
                  />
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.editNameSaveBtn}
                    disabled={savingName}
                    onPress={() => { void handleSaveDisplayName(); }}
                  >
                    {savingName
                      ? <ActivityIndicator size="small" color={COLORS.white} />
                      : <Text style={styles.editNameSaveText}>Save</Text>}
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={styles.editNameCancelBtn}
                    onPress={() => {
                      setEditingName(false);
                      setNameError(null);
                    }}
                  >
                    <Text style={styles.editNameCancelText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              )}
              {nameError && <Text accessibilityRole="alert" style={styles.editNameError}>{nameError}</Text>}
              <Text style={styles.userRole} numberOfLines={1}>
                {user ? (user.isAnonymous ? 'Guest Account' : user.email) : 'Offline Guest'}
              </Text>

              <View style={styles.levelTag}>
                <Award size={13} color={COLORS.primaryDark} />
                <Text style={styles.levelTagText}>Level {currentLevel} Player</Text>
              </View>
            </View>

            {user && !user.isAnonymous && (
              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={handleLogout}
                accessibilityLabel="Sign out"
              >
                <LogOut size={18} color={COLORS.red} />
              </TouchableOpacity>
            )}
          </View>

          {(!user || user.isAnonymous) && (
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.profileAuthCta}
              onPress={() => {
                playClick();
                openAuthModal();
              }}
            >
              {user?.isAnonymous
                ? <Cloud size={16} color={COLORS.white} />
                : <LogIn size={16} color={COLORS.white} />}
              <Text style={styles.loginSmallBtnText}>
                {user?.isAnonymous ? 'Save Progress to Account' : 'Sign In or Create Account'}
              </Text>
            </TouchableOpacity>
          )}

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
            <Cloud size={14} color={progressSyncError ? COLORS.red : cloudConnected ? '#38785A' : '#71717A'} />
            <Text
              style={[
                styles.syncText,
                { color: progressSyncError ? COLORS.red : cloudConnected ? '#38785A' : '#71717A' },
              ]}
            >
              {progressSyncError
                ? 'Cloud sync needs attention'
                : cloudConnected
                ? 'Progress synced to the cloud'
                : user
                ? 'Syncing progress...'
                : 'Saved on this device · Sign in to sync across devices'}
            </Text>
          </View>
          {progressSyncError && user && (
            <View accessibilityRole="alert" style={styles.syncErrorBox}>
              <Text style={styles.syncErrorText}>{progressSyncError}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Retry syncing progress"
                style={styles.syncRetryButton}
                onPress={retrySync}
              >
                <Text style={styles.syncRetryText}>Try again</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeadingRow}>
            <Text style={[styles.sectionTitle, styles.sectionTitleNoMargin]}>Profile photo</Text>
            <Text style={styles.sectionHint}>Personalize your account</Text>
          </View>
          <View style={styles.avatarEditorCard}>
            <View style={styles.avatarEditorPreview}>
              {uploadedAvatarUri ? (
                <Image source={{ uri: uploadedAvatarUri }} style={styles.avatarImage} accessibilityLabel="Uploaded profile photo" />
              ) : (
                <Text style={styles.avatarEditorFallback}>{progress.avatar || '🇳🇬'}</Text>
              )}
            </View>
            <View style={styles.avatarEditorCopy}>
              <Text style={styles.avatarEditorTitle}>
                {uploadedAvatarUri ? 'Custom photo' : 'Game avatar'}
              </Text>
              <Text style={styles.avatarEditorDescription}>
                Add a photo or choose one of the game avatars.
              </Text>
              <View style={styles.avatarEditorActions}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Upload a profile photo"
                  accessibilityState={{ disabled: !avatarReady || avatarUploading }}
                  style={[styles.avatarUploadButton, (!avatarReady || avatarUploading) && styles.disabledButton]}
                  onPress={handleUploadAvatar}
                  disabled={!avatarReady || avatarUploading}
                >
                  {avatarUploading ? (
                    <ActivityIndicator size="small" color={COLORS.white} />
                  ) : (
                    <ImagePlus size={15} color={COLORS.white} />
                  )}
                  <Text style={styles.avatarUploadButtonText}>
                    {avatarUploading ? 'Preparing…' : 'Upload photo'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Choose a game avatar"
                  accessibilityState={{ disabled: !avatarReady || avatarUploading }}
                  style={[styles.avatarPresetButton, (!avatarReady || avatarUploading) && styles.disabledButton]}
                  onPress={() => {
                    setAvatarError(null);
                    setAvatarPickerVisible(true);
                  }}
                  disabled={!avatarReady || avatarUploading}
                >
                  <Text style={styles.avatarPresetButtonText}>Choose preset</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
          {avatarError && (
            <View accessibilityRole="alert" style={styles.avatarErrorBox}>
              <Text style={styles.avatarErrorText}>{avatarError}</Text>
            </View>
          )}
        </View>

        {/* Stats Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Player statistics</Text>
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
          <Text style={styles.sectionTitle}>Game history & personal bests</Text>
          {progress.gameHistory.length > 0 ? (
            <View style={styles.historyList}>
              {progress.gameHistory.slice(0, 5).map((entry, index, list) => {
                const isPersonalBest = progress.personalBests[entry.gameId] === entry.score;
                return (
                  <View
                    key={`${entry.gameId}-${entry.completedAt}-${index}`}
                    style={[styles.historyRow, index === list.length - 1 && styles.rowLast]}
                  >
                    <View style={styles.historyCopy}>
                      <Text style={styles.historyTitle}>{entry.title}</Text>
                      <Text style={styles.historyMeta}>
                        {new Date(entry.completedAt).toLocaleDateString()} · {entry.xpEarned} XP
                      </Text>
                    </View>
                    <View style={styles.historyScoreWrap}>
                      <Text style={styles.historyScore}>{entry.score.toLocaleString()}</Text>
                      {isPersonalBest && <Text style={styles.personalBestLabel}>PERSONAL BEST</Text>}
                      {(entry.missedQuestionIds?.length ?? 0) > 0 && (
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`Review ${entry.missedQuestionIds?.length} missed questions from ${entry.title}`}
                          style={styles.historyReviewButton}
                          onPress={() => setHistoryReviewEntry(entry)}
                        >
                          <Text style={styles.historyReviewButtonText}>
                            Review {entry.missedQuestionIds?.length} missed
                          </Text>
                        </TouchableOpacity>
                      )}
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
          <Text style={styles.sectionTitle}>Category stats</Text>
          {categoryStats.length > 0 ? (
            <View style={styles.historyList}>
              {categoryStats.slice(0, 6).map(([category, stats], index, list) => (
                <View key={category} style={[styles.categoryRow, index === list.length - 1 && styles.rowLast]}>
                  <Text style={styles.categoryName}>{category.replace(/[-_]/g, ' ')}</Text>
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
          <Text style={styles.sectionTitle}>Trivia world exploration</Text>
          <View style={styles.locationsList}>
            {TRIVIA_LOCATIONS.map((loc, index) => {
              const unlocked = currentLevel >= loc.requiredLevel;
              return (
                <View
                  key={loc.id}
                  style={[
                    styles.locationItem,
                    index === TRIVIA_LOCATIONS.length - 1 && styles.rowLast,
                    !unlocked && styles.locationItemLocked,
                  ]}
                >
                  <View style={styles.locationIconBox}>
                    <GameIcon id={loc.id} kind="location" size={38} />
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
          <Text style={styles.sectionTitle}>Badges & achievements</Text>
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
                  <GameIcon id={a.id} kind="achievement" size={40} inverted={a.unlocked} />
                  {a.unlocked ? (
                    <View style={styles.unlockedIcon}>
                      <CheckCircle2 size={15} color={COLORS.greenDark} />
                    </View>
                  ) : (
                    <Lock size={14} color={COLORS.grayLight} />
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

      <Modal
        visible={Boolean(historyReviewEntry)}
        animationType="slide"
        transparent
        onRequestClose={() => setHistoryReviewEntry(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.historyReviewModal, { paddingBottom: Math.max(insets.bottom, 24) }]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={styles.historyReviewHeading}>
                <Text accessibilityRole="header" style={styles.modalTitle}>
                  Review missed questions
                </Text>
                <Text style={styles.modalSub}>{historyReviewEntry?.title}</Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close question review"
                onPress={() => setHistoryReviewEntry(null)}
                style={styles.modalCloseBtn}
              >
                <X size={20} color={COLORS.dark} />
              </TouchableOpacity>
            </View>
            {reviewQuestions.length > 0 ? (
              <ScrollView
                style={styles.historyReviewScroll}
                contentContainerStyle={styles.historyReviewList}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.historyReviewList}>
                  {reviewQuestions.map((question, index) => (
                    <View key={question.id} style={styles.historyReviewQuestion}>
                      <Text style={styles.historyReviewQuestionNumber}>QUESTION {index + 1}</Text>
                      <Text style={styles.historyReviewQuestionText}>{question.question_text}</Text>
                      <Text style={styles.historyReviewCorrectAnswer}>
                        Correct answer: {question.options[question.correct_option_index ?? -1]}
                      </Text>
                      {question.explanation ? (
                        <Text style={styles.historyReviewExplanation}>{question.explanation}</Text>
                      ) : null}
                    </View>
                  ))}
                </View>
                {unavailableReviewQuestionCount > 0 && (
                  <Text style={styles.unavailableReviewText}>
                    {unavailableReviewQuestionCount} question{unavailableReviewQuestionCount === 1 ? ' is' : 's are'} no longer available on this device.
                  </Text>
                )}
              </ScrollView>
            ) : (
              <Text style={styles.historyEmptyText}>
                These questions are no longer available on this device.
              </Text>
            )}
            {reviewQuestions.length > 0 && (
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.practiceHistoryButton}
                onPress={handlePracticeHistoryMisses}
              >
                <RotateCcw size={16} color={COLORS.white} />
                <Text style={styles.practiceHistoryButtonText}>Practice missed questions</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.historyReviewDone}
              onPress={() => setHistoryReviewEntry(null)}
            >
              <Text style={styles.historyReviewDoneText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={avatarPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAvatarPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.avatarPickerModal, { paddingBottom: Math.max(insets.bottom, 24) }]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={styles.avatarModalHeading}>
                <Text style={styles.modalTitle}>Choose a game avatar</Text>
                <Text style={styles.modalSub}>Select a preset for your profile.</Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close avatar selection"
                onPress={() => setAvatarPickerVisible(false)}
                style={styles.modalCloseBtn}
              >
                <X size={20} color={COLORS.dark} />
              </TouchableOpacity>
            </View>
            <View style={styles.avatarPresetGrid}>
              {PLAYER_AVATARS.map(avatar => {
                const isSelected = !uploadedAvatarUri && progress.avatar === avatar;
                return (
                  <TouchableOpacity
                    key={avatar}
                    accessibilityRole="button"
                    accessibilityLabel={`Select avatar ${avatar}`}
                    accessibilityState={{ selected: isSelected }}
                    style={[
                      styles.avatarPresetChoice,
                      isSelected && styles.avatarPresetChoiceSelected,
                    ]}
                    onPress={() => { void handleSelectAvatar(avatar); }}
                  >
                    <Text style={styles.avatarPresetEmoji}>{avatar}</Text>
                    {isSelected && <CheckCircle2 size={15} color={COLORS.green} />}
                  </TouchableOpacity>
                );
              })}
            </View>
            {avatarError && (
              <View accessibilityRole="alert" style={styles.avatarErrorBox}>
                <Text style={styles.avatarErrorText}>{avatarError}</Text>
              </View>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.avatarModalDone}
              onPress={() => setAvatarPickerVisible(false)}
            >
              <Text style={styles.avatarModalDoneText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Auth Modal */}
      <Modal
        visible={authModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAuthModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalContent, styles.authModalContent, { paddingBottom: Math.max(insets.bottom, 24) }]}>
            <View style={styles.modalHandle} />
            <ScrollView
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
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
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <SettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
      />

      <ConfirmModal
        visible={signOutConfirmVisible}
        title="Sign out?"
        message="You can sign back in anytime to restore your synced progress and friend challenges."
        confirmLabel="Sign Out"
        cancelLabel="Stay Signed In"
        tone="danger"
        onConfirm={() => { void confirmLogout(); }}
        onCancel={() => setSignOutConfirmVisible(false)}
      />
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
    paddingBottom: 36,
  },
  scrollContentCompact: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  pageHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginBottom: SPACING.lg,
  },
  pageHeadingCopy: {
    flex: 1,
  },
  pageEyebrow: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.1,
    color: COLORS.primaryDark,
  },
  pageTitle: {
    marginTop: 2,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '900',
    color: COLORS.dark,
  },
  pageSubtitle: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.gray,
  },
  pageHeadingIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1,
    borderColor: '#F3D0D3',
  },
  profileHeaderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.lg,
    ...SHADOWS.sm,
  },
  profileHeaderCardCompact: {
    padding: SPACING.lg,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  avatarContainer: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
    overflow: 'hidden',
  },
  avatarContainerCompact: {
    width: 58,
    height: 58,
    borderRadius: 19,
    marginRight: 12,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  avatarBig: {
    fontSize: 34,
  },
  avatarBigCompact: {
    fontSize: 28,
  },
  profileAuthCta: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    borderRadius: 13,
    marginBottom: SPACING.md,
  },
  userInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editNameBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  editNameBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  editNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  editNameInput: {
    flex: 1,
    minWidth: 110,
    height: 36,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    fontSize: 13,
    color: COLORS.dark,
  },
  editNameSaveBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editNameSaveText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  editNameCancelBtn: {
    height: 36,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editNameCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.gray,
  },
  editNameError: {
    fontSize: 11,
    color: COLORS.redDark,
    marginTop: 4,
  },
  userName: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '800',
    color: COLORS.dark,
  },
  userRole: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.gray,
    marginTop: 2,
  },
  levelTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    marginTop: 7,
  },
  levelTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  logoutBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.redLight,
    borderRadius: 14,
  },
  loginSmallBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    borderRadius: 13,
  },
  loginSmallBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.white,
  },
  xpSection: {
    marginTop: 0,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  xpLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: 8,
  },
  xpCurrentText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.dark,
    ...TABULAR_NUMS,
  },
  xpNextText: {
    fontSize: 11,
    textAlign: 'right',
    fontWeight: '600',
    color: COLORS.gray,
    ...TABULAR_NUMS,
  },
  progressBarBg: {
    height: 9,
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
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    marginTop: SPACING.md,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: COLORS.background,
  },
  syncErrorBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  syncErrorText: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.red,
  },
  syncRetryButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingVertical: 4,
  },
  syncRetryText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.red,
  },
  syncText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
    flexShrink: 1,
  },
  section: {
    marginBottom: SPACING.xl,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '900',
    color: COLORS.dark,
    letterSpacing: -0.2,
    marginBottom: SPACING.sm,
  },
  sectionTitleNoMargin: {
    marginBottom: 0,
  },
  sectionHint: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.gray,
  },
  avatarEditorCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: SPACING.md,
    ...SHADOWS.sm,
  },
  avatarEditorPreview: {
    width: 68,
    height: 68,
    flexShrink: 0,
    borderRadius: 22,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  avatarEditorFallback: {
    fontSize: 34,
  },
  avatarEditorCopy: {
    flex: 1,
    gap: 3,
  },
  avatarEditorTitle: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '900',
    color: COLORS.dark,
  },
  avatarEditorDescription: {
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.gray,
  },
  avatarEditorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: 6,
  },
  avatarUploadButton: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
  },
  avatarUploadButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.white,
  },
  avatarPresetButton: {
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  avatarPresetButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.dark,
  },
  disabledButton: {
    opacity: 0.55,
  },
  avatarErrorBox: {
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: COLORS.redLight,
  },
  avatarErrorText: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.redDark,
  },
  avatarPickerModal: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: 36,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: COLORS.surface,
  },
  avatarModalHeading: {
    flex: 1,
  },
  avatarPresetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
  avatarPresetChoice: {
    width: '29%',
    minWidth: 76,
    maxWidth: 120,
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  avatarPresetChoiceSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  avatarPresetEmoji: {
    fontSize: 26,
  },
  avatarModalDone: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.lg,
    borderRadius: 13,
    backgroundColor: COLORS.dark,
  },
  avatarModalDoneText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.white,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  statBox: {
    width: '48.5%',
    minHeight: 128,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: SPACING.lg,
    borderWidth: 1,
    borderBottomWidth: 3,
    borderColor: COLORS.border,
    borderBottomColor: COLORS.borderDark,
    alignItems: 'flex-start',
    ...SHADOWS.sm,
  },
  statIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.dark,
    ...TABULAR_NUMS,
  },
  statLabel: {
    fontSize: 12,
    lineHeight: 17,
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
  historyTitle: { color: COLORS.dark, fontSize: 13, fontWeight: '800' },
  historyMeta: { color: COLORS.gray, fontSize: 11 },
  historyScoreWrap: { alignItems: 'flex-end', gap: 3 },
  historyScore: { color: COLORS.dark, fontSize: 14, fontWeight: '700', ...TABULAR_NUMS },
  personalBestLabel: { color: COLORS.greenDark, fontSize: 9, fontWeight: '900', letterSpacing: 0.4 },
  historyReviewButton: { paddingVertical: 4 },
  historyReviewButtonText: { color: COLORS.primaryDark, fontSize: 10, fontWeight: '900' },
  historyEmpty: { backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, padding: SPACING.lg },
  historyEmptyText: { color: COLORS.gray, fontSize: 12, lineHeight: 18 },
  categoryRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  categoryName: { flex: 1, color: COLORS.dark, fontSize: 12, fontWeight: '800', textTransform: 'capitalize' },
  categoryMetric: { color: COLORS.gray, fontSize: 11, fontWeight: '700' },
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
    marginRight: SPACING.md,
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
  rowLast: {
    borderBottomWidth: 0,
  },
  achievementsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  badgeCard: {
    width: '48.5%',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: SPACING.md,
    borderWidth: 1,
    borderBottomWidth: 3,
    borderColor: COLORS.border,
    borderBottomColor: COLORS.borderDark,
    ...SHADOWS.sm,
  },
  badgeCardLocked: {
    opacity: 0.62,
    backgroundColor: '#FAF9F6',
    borderBottomWidth: 1,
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
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
    backgroundColor: COLORS.primaryLight,
    padding: SPACING.lg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    marginTop: SPACING.sm,
  },
  signInBannerTextWrap: {
    gap: 2,
  },
  signInBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.dark,
  },
  signInBannerSub: {
    fontSize: 12,
    color: COLORS.primaryDark,
    lineHeight: 17,
  },
  signInBannerBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  signInBannerBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.white,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: 'flex-end',
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginBottom: SPACING.md,
  },
  modalContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.md,
    paddingBottom: 36,
  },
  authModalContent: {
    maxHeight: '90%',
  },
  historyReviewModal: { maxHeight: '85%', gap: SPACING.sm },
  historyReviewHeading: { flex: 1 },
  historyReviewScroll: { flexShrink: 1 },
  historyReviewList: { gap: SPACING.sm, paddingBottom: SPACING.sm },
  historyReviewQuestion: { gap: 6, padding: SPACING.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14 },
  historyReviewQuestionNumber: { color: COLORS.gray, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  historyReviewQuestionText: { color: COLORS.dark, fontSize: 13, lineHeight: 19, fontWeight: '800' },
  historyReviewCorrectAnswer: { color: COLORS.greenDark, fontSize: 11, lineHeight: 16, fontWeight: '800' },
  historyReviewExplanation: { color: COLORS.gray, fontSize: 11, lineHeight: 16 },
  unavailableReviewText: { color: COLORS.gray, fontSize: 11, lineHeight: 16 },
  practiceHistoryButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
  },
  practiceHistoryButtonText: { color: COLORS.white, fontSize: 12, fontWeight: '900' },
  historyReviewDone: { minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  historyReviewDoneText: { color: COLORS.dark, fontSize: 12, fontWeight: '800' },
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
