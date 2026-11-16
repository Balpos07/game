import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Play, Sparkles, Trophy, Flame, ChevronRight, Lock, CheckCircle2 } from 'lucide-react-native';
import Header from '@/components/Header';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { useQuizStore } from '@/store/useQuizStore';
import { useQuestionBank } from '@/hooks/useQuestionBank';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import {
  QUESTION_CATEGORIES,
  type QuestionCategory,
  type DifficultyLevel,
  type Question,
} from '@/types/quiz';
import {
  DAILY_MISSIONS,
  getWeeklyEvent,
  TRIVIA_LOCATIONS,
  type TriviaLocation,
} from '@/lib/gameContent';
import { XP_PER_LEVEL } from '@/lib/playerProgress';

const CATEGORY_EMOJIS: Record<string, string> = {
  nigerian_culture: '🇳🇬',
  history: '📜',
  technology: '💻',
  geography: '🌍',
  world_capitals: '🏛️',
  landmarks: '🗿',
  all: '✨',
};

export default function PlayScreen() {
  const router = useRouter();
  const { startQuiz } = useQuizStore();
  const { questions: questionBank, ready: bankReady } = useQuestionBank();
  const { user, loading: authLoading } = useAuth();
  const { progress } = usePlayerProgress(user?.uid ?? null, authLoading);
  const { playClick } = useSoundEffects();

  const [selectedCategory, setSelectedCategory] = useState<QuestionCategory | 'all'>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel | 'all'>('all');

  const currentLevel = Math.floor(progress.xp / XP_PER_LEVEL) + 1;
  const currentLevelXp = progress.xp % XP_PER_LEVEL;
  const weeklyEvent = getWeeklyEvent();

  const handleStartQuiz = (categoryFilter?: QuestionCategory | 'all', diffFilter?: DifficultyLevel | 'all') => {
    playClick();
    const cat = categoryFilter ?? selectedCategory;
    const diff = diffFilter ?? selectedDifficulty;

    let filtered = [...questionBank];
    if (cat !== 'all') {
      filtered = filtered.filter(q => q.category === cat);
    }
    if (diff !== 'all') {
      filtered = filtered.filter(q => q.difficulty === diff);
    }

    if (filtered.length === 0) {
      filtered = [...questionBank];
    }

    // Shuffle and pick 10 questions
    const shuffled = filtered.sort(() => 0.5 - Math.random()).slice(0, 10);
    startQuiz(shuffled);
    router.push('/quiz');
  };

  const handleLocationPress = (loc: TriviaLocation) => {
    if (currentLevel < loc.requiredLevel) return;
    handleStartQuiz(loc.category, 'all');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header
        streak={progress.currentDailyStreak}
        level={currentLevel}
        avatar={progress.avatar}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroBadgeRow}>
            <View style={styles.heroPill}>
              <Sparkles size={14} color="#D4A300" />
              <Text style={styles.heroPillText}>DAILY TRIVIA</Text>
            </View>
            <Text style={styles.questionCountText}>
              {bankReady ? `${questionBank.length}+ Questions` : 'Loading...'}
            </Text>
          </View>

          <Text style={styles.heroTitle}>Level Up Your Tech &amp; Naija Knowledge</Text>
          <Text style={styles.heroSubtitle}>
            10 questions • 15s per question • Speed &amp; streak multipliers
          </Text>

          <TouchableOpacity
            style={styles.playButton}
            onPress={() => handleStartQuiz()}
            activeOpacity={0.85}
          >
            <View style={styles.playIconContainer}>
              <Play size={18} color="#FFFFFF" fill="#FFFFFF" />
            </View>
            <Text style={styles.playButtonText}>Start Quick Round</Text>
          </TouchableOpacity>
        </View>

        {/* Level XP Progress Bar */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <View style={styles.levelInfo}>
              <Text style={styles.levelTitle}>Level {currentLevel}</Text>
              <Text style={styles.xpText}>{currentLevelXp} / {XP_PER_LEVEL} XP</Text>
            </View>
            <View style={styles.gamesPlayedTag}>
              <Trophy size={14} color={COLORS.blue} />
              <Text style={styles.gamesPlayedText}>{progress.gamesPlayed} Played</Text>
            </View>
          </View>
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min(100, (currentLevelXp / XP_PER_LEVEL) * 100)}%` },
              ]}
            />
          </View>
        </View>

        {/* Weekly Event Spotlight */}
        <TouchableOpacity
          style={styles.eventCard}
          onPress={() => handleStartQuiz(weeklyEvent.event.category, 'all')}
          activeOpacity={0.85}
        >
          <View style={styles.eventIconBox}>
            <Text style={styles.eventEmoji}>{weeklyEvent.event.emoji}</Text>
          </View>
          <View style={styles.eventDetails}>
            <View style={styles.eventBadgeRow}>
              <Text style={styles.eventBadge}>WEEKLY SPOTLIGHT</Text>
            </View>
            <Text style={styles.eventTitle}>{weeklyEvent.event.title}</Text>
            <Text style={styles.eventDesc} numberOfLines={2}>
              {weeklyEvent.event.description}
            </Text>
          </View>
          <ChevronRight size={20} color={COLORS.grayLight} />
        </TouchableOpacity>

        {/* Daily Missions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily Missions</Text>
          <View style={styles.missionsList}>
            {DAILY_MISSIONS.map(m => {
              const isDone = progress.completedDailyMissionIds.includes(m.id);
              return (
                <View key={m.id} style={[styles.missionItem, isDone && styles.missionItemDone]}>
                  {isDone ? (
                    <CheckCircle2 size={20} color={COLORS.green} />
                  ) : (
                    <View style={styles.missionCircle} />
                  )}
                  <View style={styles.missionTextGroup}>
                    <Text style={[styles.missionTitle, isDone && styles.missionTitleDone]}>
                      {m.title}
                    </Text>
                    <Text style={styles.missionDesc}>{m.description}</Text>
                  </View>
                  <View style={styles.xpRewardBadge}>
                    <Text style={styles.xpRewardText}>+{m.rewardXp} XP</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Category Filter */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Filter Category</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <TouchableOpacity
              style={[
                styles.chip,
                selectedCategory === 'all' && styles.chipActive,
              ]}
              onPress={() => {
                playClick();
                setSelectedCategory('all');
              }}
            >
              <Text style={styles.chipEmoji}>✨</Text>
              <Text
                style={[
                  styles.chipText,
                  selectedCategory === 'all' && styles.chipTextActive,
                ]}
              >
                All Topics
              </Text>
            </TouchableOpacity>

            {QUESTION_CATEGORIES.map(cat => {
              const isActive = selectedCategory === cat.value;
              return (
                <TouchableOpacity
                  key={cat.value}
                  style={[styles.chip, isActive && styles.chipActive]}
                  onPress={() => {
                    playClick();
                    setSelectedCategory(cat.value);
                  }}
                >
                  <Text style={styles.chipEmoji}>
                    {CATEGORY_EMOJIS[cat.value] || '📌'}
                  </Text>
                  <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Difficulty Filter */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Difficulty Level</Text>
          <View style={styles.difficultyRow}>
            {(['all', 'easy', 'medium', 'hard'] as const).map(diff => {
              const isActive = selectedDifficulty === diff;
              return (
                <TouchableOpacity
                  key={diff}
                  style={[styles.diffButton, isActive && styles.diffButtonActive]}
                  onPress={() => {
                    playClick();
                    setSelectedDifficulty(diff);
                  }}
                >
                  <Text
                    style={[
                      styles.diffButtonText,
                      isActive && styles.diffButtonTextActive,
                    ]}
                  >
                    {diff === 'all' ? 'Any' : diff.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Trivia Locations */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Trivia Locations</Text>
          <View style={styles.locationsGrid}>
            {TRIVIA_LOCATIONS.map(loc => {
              const isLocked = currentLevel < loc.requiredLevel;
              return (
                <TouchableOpacity
                  key={loc.id}
                  style={[styles.locationCard, isLocked && styles.locationLocked]}
                  onPress={() => handleLocationPress(loc)}
                  activeOpacity={0.8}
                >
                  <View style={styles.locationHeader}>
                    <Text style={styles.locationEmoji}>{loc.emoji}</Text>
                    {isLocked ? (
                      <View style={styles.lockBadge}>
                        <Lock size={12} color="#FFFFFF" />
                        <Text style={styles.lockText}>Lv. {loc.requiredLevel}</Text>
                      </View>
                    ) : (
                      <View style={styles.openBadge}>
                        <Text style={styles.openText}>OPEN</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.locationName}>{loc.name}</Text>
                  <Text style={styles.locationDesc} numberOfLines={2}>
                    {loc.description}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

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
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 24,
    padding: SPACING.xl,
    ...SHADOWS.md,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  heroPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.dark,
    letterSpacing: 0.5,
  },
  questionCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(30,30,30,0.6)',
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.dark,
    lineHeight: 30,
    marginBottom: SPACING.xs,
  },
  heroSubtitle: {
    fontSize: 13,
    color: 'rgba(30,30,30,0.7)',
    fontWeight: '500',
    marginBottom: SPACING.lg,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.dark,
    borderRadius: 16,
    paddingVertical: 14,
    ...SHADOWS.md,
  },
  playIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  progressCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  levelInfo: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.sm,
  },
  levelTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.dark,
  },
  xpText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.gray,
  },
  gamesPlayedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.blueLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  gamesPlayedText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.blue,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  eventIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.blueLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  eventEmoji: {
    fontSize: 24,
  },
  eventDetails: {
    flex: 1,
  },
  eventBadgeRow: {
    marginBottom: 2,
  },
  eventBadge: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.blue,
    letterSpacing: 0.5,
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.dark,
  },
  eventDesc: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 2,
  },
  section: {
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.dark,
  },
  missionsList: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.md,
  },
  missionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  missionItemDone: {
    opacity: 0.7,
  },
  missionCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#CBD5E1',
  },
  missionTextGroup: {
    flex: 1,
  },
  missionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.dark,
  },
  missionTitleDone: {
    textDecorationLine: 'line-through',
  },
  missionDesc: {
    fontSize: 12,
    color: COLORS.gray,
  },
  xpRewardBadge: {
    backgroundColor: COLORS.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  xpRewardText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.green,
  },
  chipRow: {
    gap: SPACING.sm,
    paddingVertical: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  chipActive: {
    backgroundColor: COLORS.dark,
    borderColor: COLORS.dark,
  },
  chipEmoji: {
    fontSize: 14,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.dark,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  difficultyRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  diffButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingVertical: 10,
    borderRadius: 14,
  },
  diffButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primaryDark,
  },
  diffButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.dark,
  },
  diffButtonTextActive: {
    color: COLORS.dark,
  },
  locationsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  locationCard: {
    width: '47.5%',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  locationLocked: {
    opacity: 0.6,
  },
  locationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  locationEmoji: {
    fontSize: 28,
  },
  lockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.dark,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  lockText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  openBadge: {
    backgroundColor: COLORS.greenLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  openText: {
    color: COLORS.green,
    fontSize: 9,
    fontWeight: '800',
  },
  locationName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.dark,
  },
  locationDesc: {
    fontSize: 11,
    color: COLORS.gray,
    marginTop: 2,
  },
});
