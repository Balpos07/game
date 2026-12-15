import React from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useRouter } from 'expo-router';
import { CalendarDays, CheckCircle2, ChevronRight, Lock, Target } from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { usePlayerProgress } from '@/hooks/usePlayerProgress';
import { useQuestionBank } from '@/hooks/useQuestionBank';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useQuizStore } from '@/store/useQuizStore';
import { XP_PER_LEVEL } from '@/lib/playerProgress';
import {
  DAILY_MISSIONS,
  getWeeklyEvent,
  STORY_QUESTS,
  type StoryQuest,
  type WeeklyEvent,
} from '@/lib/gameContent';
import type { Question, QuestionCategory } from '@/types/quiz';

function pickQuestions(
  questions: Question[],
  category: QuestionCategory | 'all',
  count: number,
) {
  const matching = category === 'all'
    ? [...questions]
    : questions.filter(question => question.category === category);
  return matching.sort(() => 0.5 - Math.random()).slice(0, count);
}

export default function ChallengesScreen() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { progress } = usePlayerProgress(user?.uid ?? null, authLoading);
  const { questions, ready, error: questionError } = useQuestionBank();
  const { playClick } = useSoundEffects();
  const { startQuiz } = useQuizStore();
  const currentLevel = Math.floor(progress.xp / XP_PER_LEVEL) + 1;
  const weeklyEvent = getWeeklyEvent();

  const startChallenge = (
    category: QuestionCategory | 'all',
    count: number,
    run: { type: 'daily' | 'event' | 'story'; id: string },
  ) => {
    if (!ready) return;
    playClick();
    const selected = pickQuestions(questions, category, count);
    if (selected.length === 0) return;
    startQuiz(selected, run);
    router.push('/quiz');
  };

  const startDailyChallenge = () => {
    startChallenge('all', 5, { type: 'daily', id: 'daily-five' });
  };

  const startWeeklyChallenge = (event: WeeklyEvent) => {
    startChallenge(event.category, 5, { type: 'event', id: event.id });
  };

  const startStoryChallenge = (quest: StoryQuest) => {
    if (currentLevel < quest.requiredLevel) return;
    startChallenge(quest.category, 5, { type: 'story', id: quest.id });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Challenges</Text>
        <Text style={styles.headerSubtitle}>Daily goals, weekly spotlights, and story quests</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!ready && (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Loading challenge questions"
            style={styles.questionBankStatus}
          >
            <ActivityIndicator size="small" color={COLORS.primaryDark} />
            <Text style={styles.questionBankStatusText}>Preparing your challenge questions…</Text>
          </View>
        )}
        {questionError && (
          <View accessibilityRole="alert" style={styles.questionBankNotice}>
            <Text style={styles.questionBankStatusText}>
              Online questions are unavailable. Challenges can still use the built-in question pack.
            </Text>
          </View>
        )}
        <TouchableOpacity
          style={[styles.featuredCard, !ready && styles.disabledCard]}
          onPress={startDailyChallenge}
          activeOpacity={0.85}
          disabled={!ready}
        >
          <View style={styles.featuredIcon}>
            <CalendarDays size={22} color={COLORS.dark} />
          </View>
          <View style={styles.featuredCopy}>
            <Text style={styles.cardEyebrow}>DAILY CHALLENGE</Text>
            <Text style={styles.featuredTitle}>Five-question sprint</Text>
            <Text style={styles.featuredDescription}>A fresh mixed round worth +10 XP on completion.</Text>
          </View>
          <ChevronRight size={20} color={COLORS.white} />
        </TouchableOpacity>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily goals</Text>
          {DAILY_MISSIONS.map(mission => {
            const complete = progress.completedDailyMissionIds.includes(mission.id);
            return (
              <View key={mission.id} style={[styles.goalCard, complete && styles.goalComplete]}>
                {complete
                  ? <CheckCircle2 size={20} color={COLORS.green} />
                  : <Target size={20} color={COLORS.blue} />}
                <View style={styles.goalCopy}>
                  <Text style={[styles.goalTitle, complete && styles.goalTitleComplete]}>
                    {mission.title}
                  </Text>
                  <Text style={styles.goalDescription}>{mission.description}</Text>
                </View>
                <Text style={styles.rewardText}>+{mission.rewardXp} XP</Text>
              </View>
            );
          })}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Weekly spotlight</Text>
          <TouchableOpacity
            style={[styles.eventCard, !ready && styles.disabledCard]}
            onPress={() => startWeeklyChallenge(weeklyEvent.event)}
            disabled={!ready}
          >
            <Text style={styles.eventEmoji}>{weeklyEvent.event.emoji}</Text>
            <View style={styles.eventCopy}>
              <Text style={styles.cardEyebrow}>THIS WEEK</Text>
              <Text style={styles.eventTitle}>{weeklyEvent.event.title}</Text>
              <Text style={styles.eventDescription}>{weeklyEvent.event.description}</Text>
            </View>
            <Text style={styles.eventXp}>+20 XP</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Story quests</Text>
          {STORY_QUESTS.map(quest => {
            const unlocked = currentLevel >= quest.requiredLevel;
            const complete = progress.completedStoryQuestIds.includes(quest.id);
            return (
              <TouchableOpacity
                key={quest.id}
                style={[styles.questCard, (!unlocked || !ready) && styles.disabledCard]}
                onPress={() => startStoryChallenge(quest)}
                disabled={!unlocked || !ready}
                activeOpacity={0.85}
              >
                <Text style={styles.questEmoji}>{quest.emoji}</Text>
                <View style={styles.questCopy}>
                  <Text style={styles.questTitle}>{quest.title}</Text>
                  <Text style={styles.questDescription}>{quest.description}</Text>
                  <Text style={styles.questLocation}>{quest.location}</Text>
                </View>
                {complete ? (
                  <CheckCircle2 size={20} color={COLORS.green} />
                ) : unlocked ? (
                  <Text style={styles.questXp}>+25 XP</Text>
                ) : (
                  <View style={styles.lockedBadge}>
                    <Lock size={13} color={COLORS.gray} />
                    <Text style={styles.lockedText}>Lv {quest.requiredLevel}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.surface },
  header: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: { fontSize: 24, lineHeight: 30, fontWeight: '900', color: COLORS.dark },
  headerSubtitle: { marginTop: 4, fontSize: 13, lineHeight: 18, color: COLORS.gray, fontWeight: '600' },
  scrollContent: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40, gap: 18, backgroundColor: COLORS.background },
  questionBankStatus: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, paddingHorizontal: SPACING.md },
  questionBankNotice: { padding: SPACING.md, backgroundColor: COLORS.blueLight, borderWidth: 1, borderColor: '#C9DCF8', borderRadius: 14 },
  questionBankStatusText: { color: COLORS.blueDark, fontSize: 11, lineHeight: 16 },
  featuredCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F1B5B5',
    padding: SPACING.lg,
  },
  featuredIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
  },
  featuredCopy: { flex: 1 },
  cardEyebrow: { fontSize: 10, fontWeight: '900', color: COLORS.primaryDark, letterSpacing: 0.6 },
  featuredTitle: { marginTop: 3, fontSize: 17, fontWeight: '900', color: COLORS.dark },
  featuredDescription: { marginTop: 3, fontSize: 12, color: COLORS.gray, lineHeight: 17 },
  disabledCard: { opacity: 0.55 },
  section: { gap: SPACING.sm },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: COLORS.dark },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  goalComplete: { backgroundColor: COLORS.greenLight, borderColor: '#B7E2C2' },
  goalCopy: { flex: 1 },
  goalTitle: { fontSize: 14, fontWeight: '800', color: COLORS.dark },
  goalTitleComplete: { color: COLORS.greenDark },
  goalDescription: { marginTop: 2, fontSize: 12, color: COLORS.gray },
  rewardText: { fontSize: 12, fontWeight: '900', color: COLORS.primaryDark },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.blueLight,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#C9DCF8',
    padding: SPACING.lg,
  },
  eventEmoji: { fontSize: 34 },
  eventCopy: { flex: 1 },
  eventTitle: { marginTop: 2, fontSize: 15, fontWeight: '900', color: COLORS.dark },
  eventDescription: { marginTop: 3, fontSize: 12, color: COLORS.gray, lineHeight: 17 },
  eventXp: { fontSize: 12, fontWeight: '900', color: COLORS.blueDark },
  questCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    ...SHADOWS.sm,
  },
  questEmoji: { fontSize: 30 },
  questCopy: { flex: 1 },
  questTitle: { fontSize: 15, fontWeight: '900', color: COLORS.dark },
  questDescription: { marginTop: 3, fontSize: 12, color: COLORS.gray, lineHeight: 16 },
  questLocation: { marginTop: 4, fontSize: 10, fontWeight: '800', color: COLORS.blueDark },
  questXp: { fontSize: 12, fontWeight: '900', color: COLORS.primaryDark },
  lockedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lockedText: { fontSize: 11, fontWeight: '800', color: COLORS.gray },
});
