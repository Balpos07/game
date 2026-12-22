import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { useRouter } from 'expo-router';
import { CalendarDays, CheckCircle2, ChevronRight, Lock, Target } from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING, TABULAR_NUMS } from '@/constants/theme';
import { GameIcon } from '@/components/ui';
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
  const { width } = useWindowDimensions();
  const isCompact = width < 420;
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
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <View style={[styles.header, isCompact && styles.headerCompact]}>
        <Text style={styles.headerEyebrow}>DAILY &amp; STORY</Text>
        <Text style={[styles.headerTitle, isCompact && styles.headerTitleCompact]}>Challenges</Text>
        <Text style={styles.headerSubtitle}>Daily goals, weekly spotlights, and story quests.</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, isCompact && styles.scrollContentCompact]}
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
          accessibilityRole="button"
          style={[styles.featuredCard, !ready && styles.disabledCard]}
          onPress={startDailyChallenge}
          activeOpacity={0.88}
          disabled={!ready}
        >
          <View style={styles.featuredGlow} pointerEvents="none" />
          <View style={styles.featuredIcon}>
            <CalendarDays size={22} color={COLORS.white} />
          </View>
          <View style={styles.featuredCopy}>
            <Text style={styles.featuredEyebrow}>DAILY CHALLENGE</Text>
            <Text style={styles.featuredTitle}>Five-question sprint</Text>
            <Text style={styles.featuredDescription}>A fresh mixed round worth +10 XP on completion.</Text>
          </View>
          <View style={styles.featuredChevron}>
            <ChevronRight size={19} color={COLORS.white} />
          </View>
        </TouchableOpacity>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily goals</Text>
          {DAILY_MISSIONS.map(mission => {
            const complete = progress.completedDailyMissionIds.includes(mission.id);
            return (
              <View key={mission.id} style={[styles.goalCard, complete && styles.goalComplete]}>
                <View style={[styles.goalIconWrap, complete && styles.goalIconComplete]}>
                  {complete
                    ? <CheckCircle2 size={18} color={COLORS.greenDark} />
                    : <Target size={18} color={COLORS.blueDark} />}
                </View>
                <View style={styles.goalCopy}>
                  <Text style={[styles.goalTitle, complete && styles.goalTitleComplete]}>
                    {mission.title}
                  </Text>
                  <Text style={styles.goalDescription}>{mission.description}</Text>
                </View>
                <View style={[styles.rewardPill, complete && styles.rewardPillComplete]}>
                  <Text style={[styles.rewardText, complete && styles.rewardTextComplete]}>+{mission.rewardXp} XP</Text>
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Weekly spotlight</Text>
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.85}
            style={[styles.eventCard, !ready && styles.disabledCard]}
            onPress={() => startWeeklyChallenge(weeklyEvent.event)}
            disabled={!ready}
          >
            <GameIcon id={weeklyEvent.event.id} kind="event" size={50} />
            <View style={styles.eventCopy}>
              <Text style={styles.eventEyebrow}>THIS WEEK</Text>
              <Text style={styles.eventTitle}>{weeklyEvent.event.title}</Text>
              <Text style={styles.eventDescription}>{weeklyEvent.event.description}</Text>
            </View>
            <View style={styles.eventXpPill}>
              <Text style={styles.eventXp}>+20 XP</Text>
            </View>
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
                accessibilityRole="button"
                style={[styles.questCard, (!unlocked || !ready) && styles.disabledCard]}
                onPress={() => startStoryChallenge(quest)}
                disabled={!unlocked || !ready}
                activeOpacity={0.85}
              >
                <GameIcon id={quest.id} kind="event" size={46} />
                <View style={styles.questCopy}>
                  <Text style={styles.questTitle}>{quest.title}</Text>
                  <Text style={styles.questDescription}>{quest.description}</Text>
                  <Text style={styles.questLocation}>{quest.location}</Text>
                </View>
                {complete ? (
                  <View style={styles.questCompleteIcon}>
                    <CheckCircle2 size={18} color={COLORS.greenDark} />
                  </View>
                ) : unlocked ? (
                  <View style={styles.questXpPill}>
                    <Text style={styles.questXp}>+25 XP</Text>
                  </View>
                ) : (
                  <View style={styles.lockedBadge}>
                    <Lock size={12} color={COLORS.gray} />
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
    paddingBottom: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerCompact: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
  headerEyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.3, color: COLORS.primaryDark },
  headerTitle: { marginTop: 2, fontSize: 24, lineHeight: 30, fontWeight: '700', color: COLORS.dark, letterSpacing: -0.3 },
  headerTitleCompact: { fontSize: 22, lineHeight: 27 },
  headerSubtitle: { marginTop: 2, fontSize: 13, lineHeight: 18, color: COLORS.gray, fontWeight: '500' },
  scrollContent: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 20, backgroundColor: COLORS.background, flexGrow: 1 },
  scrollContentCompact: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24, gap: 16 },
  questionBankStatus: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, paddingHorizontal: SPACING.md },
  questionBankNotice: { padding: SPACING.md, backgroundColor: COLORS.blueLight, borderWidth: 1, borderColor: COLORS.blueBorder, borderRadius: 14 },
  questionBankStatusText: { color: COLORS.blueDark, fontSize: 12, lineHeight: 17 },
  featuredCard: {
    overflow: 'hidden',
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.dark,
    borderRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 4,
    borderColor: COLORS.darkBorder,
    borderBottomColor: '#0B0D14',
    padding: 18,
    ...SHADOWS.lg,
  },
  featuredGlow: { position: 'absolute', top: -40, right: -30, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(201, 42, 55, 0.28)' },
  featuredIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
  },
  featuredCopy: { flex: 1, minWidth: 0 },
  featuredEyebrow: { fontSize: 10, fontWeight: '700', color: COLORS.gold, letterSpacing: 1.1 },
  featuredTitle: { marginTop: 3, fontSize: 18, fontWeight: '700', color: COLORS.white, letterSpacing: -0.2 },
  featuredDescription: { marginTop: 3, fontSize: 12, color: '#CBD1DF', lineHeight: 17 },
  featuredChevron: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  disabledCard: { opacity: 0.55 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: COLORS.dark, letterSpacing: -0.2 },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    ...SHADOWS.sm,
  },
  goalComplete: { backgroundColor: COLORS.greenLight, borderColor: COLORS.greenBorder },
  goalIconWrap: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.blueLight },
  goalIconComplete: { backgroundColor: COLORS.white },
  goalCopy: { flex: 1, minWidth: 0 },
  goalTitle: { fontSize: 14, fontWeight: '700', color: COLORS.dark },
  goalTitleComplete: { color: COLORS.greenDark },
  goalDescription: { marginTop: 2, fontSize: 12, color: COLORS.gray, lineHeight: 17 },
  rewardPill: { flexShrink: 0, backgroundColor: COLORS.primaryLight, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  rewardPillComplete: { backgroundColor: COLORS.white },
  rewardText: { fontSize: 11, fontWeight: '700', color: COLORS.primaryDark, ...TABULAR_NUMS },
  rewardTextComplete: { color: COLORS.greenDark },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.blueLight,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.blueBorder,
    padding: 16,
    ...SHADOWS.sm,
  },
  eventEmojiWrap: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white },
  eventEmoji: { fontSize: 28 },
  eventCopy: { flex: 1, minWidth: 0 },
  eventEyebrow: { fontSize: 10, fontWeight: '700', color: COLORS.blueDark, letterSpacing: 1 },
  eventTitle: { marginTop: 2, fontSize: 16, fontWeight: '700', color: COLORS.dark },
  eventDescription: { marginTop: 3, fontSize: 12, color: '#425574', lineHeight: 17 },
  eventXpPill: { flexShrink: 0, backgroundColor: COLORS.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  eventXp: { fontSize: 11, fontWeight: '700', color: COLORS.blueDark, ...TABULAR_NUMS },
  questCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    ...SHADOWS.sm,
  },
  questEmojiWrap: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  questEmoji: { fontSize: 25 },
  questCopy: { flex: 1, minWidth: 0 },
  questTitle: { fontSize: 15, fontWeight: '700', color: COLORS.dark },
  questDescription: { marginTop: 2, fontSize: 12, color: COLORS.gray, lineHeight: 17 },
  questLocation: { marginTop: 4, fontSize: 11, fontWeight: '600', color: COLORS.blueDark },
  questCompleteIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.greenLight },
  questXpPill: { flexShrink: 0, backgroundColor: COLORS.goldLight, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  questXp: { fontSize: 11, fontWeight: '700', color: COLORS.goldDark, ...TABULAR_NUMS },
  lockedBadge: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.borderLight, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
  lockedText: { fontSize: 11, fontWeight: '700', color: COLORS.gray },
});
