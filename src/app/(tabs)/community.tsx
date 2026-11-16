import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  Alert,
} from 'react-native';
import { Users, Vote, Send, Sparkles, MessageSquare, ExternalLink, Check } from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { getFirebaseDb } from '@/lib/firebase';
import { collection, addDoc } from 'firebase/firestore';

type PollOption = {
  id: string;
  label: string;
  votes: number;
};

const DEFAULT_POLL: { question: string; options: PollOption[] } = {
  question: 'What topic should we add more trivia questions for in the next update?',
  options: [
    { id: '1', label: '🇳🇬 Nigerian Music & Afrobeats History', votes: 142 },
    { id: '2', label: '💻 Web3 & Fintech in Africa', votes: 98 },
    { id: '3', label: '🎬 Nollywood Classics & Cinema', votes: 85 },
    { id: '4', label: '🌍 African Geography & Kingdoms', votes: 110 },
  ],
};

const COMMUNITY_EVENTS = [
  {
    id: 'e1',
    title: 'DevFest Lagos 2026',
    date: 'Upcoming • Landmark Centre',
    tag: 'Conference',
    desc: 'The biggest developer gathering in Sub-Saharan Africa. Join the trivia booth live!',
    accent: COLORS.blue,
  },
  {
    id: 'e2',
    title: 'Visuals & UI Meetup',
    date: 'Monthly Virtual',
    tag: 'Community',
    desc: 'Designers and frontend engineers discussing typography, motion, and design tokens.',
    accent: COLORS.green,
  },
];

export default function CommunityScreen() {
  const { user } = useAuth();
  const { playClick, playCorrect } = useSoundEffects();

  const [poll, setPoll] = useState(DEFAULT_POLL);
  const [selectedVote, setSelectedVote] = useState<string | null>(null);
  const [hasVoted, setHasVoted] = useState(false);

  // Feedback form
  const [feedback, setFeedback] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);

  const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes, 0) + (hasVoted ? 1 : 0);

  const handleVote = (optionId: string) => {
    if (hasVoted) return;
    playCorrect();
    setSelectedVote(optionId);
    setHasVoted(true);
    setPoll(prev => ({
      ...prev,
      options: prev.options.map(o => o.id === optionId ? { ...o, votes: o.votes + 1 } : o),
    }));
  };

  const handleSendFeedback = async () => {
    if (!feedback.trim()) return;
    try {
      playClick();
      setSendingFeedback(true);
      const db = getFirebaseDb();
      if (db && user) {
        await addDoc(collection(db, 'questionReports'), {
          questionId: 'general_feedback',
          reason: 'other',
          details: feedback.trim(),
          uid: user.uid,
          name: user.displayName || 'Player',
          status: 'open',
          createdAt: Date.now(),
        });
      }
      setFeedbackSent(true);
      setFeedback('');
    } catch {
      // ignore
    } finally {
      setSendingFeedback(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Community &amp; Polls</Text>
        <Text style={styles.headerSubtitle}>DevN&apos;Visuals Community Hub</Text>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Weekly Poll */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconCircle}>
              <Vote size={18} color="#FA7B17" />
            </View>
            <View>
              <Text style={styles.cardBadge}>WEEKLY COMMUNITY POLL</Text>
              <Text style={styles.cardTitle}>{poll.question}</Text>
            </View>
          </View>

          <View style={styles.pollOptionsContainer}>
            {poll.options.map(option => {
              const isSelected = selectedVote === option.id;
              const percentage = Math.round((option.votes / totalVotes) * 100);

              return (
                <TouchableOpacity
                  key={option.id}
                  style={[
                    styles.pollOptionButton,
                    isSelected && styles.pollOptionSelected,
                  ]}
                  onPress={() => handleVote(option.id)}
                  activeOpacity={hasVoted ? 1 : 0.8}
                >
                  {/* Progress background fill when voted */}
                  {hasVoted && (
                    <View
                      style={[
                        styles.pollFill,
                        { width: `${percentage}%` },
                        isSelected && { backgroundColor: COLORS.primaryLight },
                      ]}
                    />
                  )}

                  <View style={styles.pollOptionContent}>
                    <Text
                      style={[
                        styles.pollOptionLabel,
                        isSelected && { fontWeight: '800', color: COLORS.dark },
                      ]}
                    >
                      {option.label}
                    </Text>
                    {hasVoted && (
                      <Text style={styles.percentageText}>{percentage}%</Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.voteFooterText}>{totalVotes} community votes cast</Text>
        </View>

        {/* Community Events */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Community Spotlights</Text>
          {COMMUNITY_EVENTS.map(event => (
            <View key={event.id} style={styles.eventCard}>
              <View style={[styles.eventTag, { backgroundColor: `${event.accent}15` }]}>
                <Text style={[styles.eventTagText, { color: event.accent }]}>
                  {event.tag}
                </Text>
              </View>
              <Text style={styles.eventTitle}>{event.title}</Text>
              <Text style={styles.eventDate}>{event.date}</Text>
              <Text style={styles.eventDesc}>{event.desc}</Text>
            </View>
          ))}
        </View>

        {/* Suggest a Question / Feedback */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconCircle, { backgroundColor: COLORS.greenLight }]}>
              <MessageSquare size={18} color={COLORS.green} />
            </View>
            <View>
              <Text style={[styles.cardBadge, { color: COLORS.green }]}>CONTRIBUTE</Text>
              <Text style={styles.cardTitle}>Suggest a Question or Idea</Text>
            </View>
          </View>
          <Text style={styles.cardDesc}>
            Got a great trivia question about tech or Nigerian culture? Drop it below to be featured!
          </Text>

          {feedbackSent ? (
            <View style={styles.successBox}>
              <Check size={18} color={COLORS.green} />
              <Text style={styles.successText}>Thank you! Your suggestion was sent.</Text>
            </View>
          ) : (
            <>
              <TextInput
                style={styles.textArea}
                placeholder="Type your question or feedback..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                value={feedback}
                onChangeText={setFeedback}
              />
              <TouchableOpacity
                style={[styles.sendBtn, !feedback.trim() && { opacity: 0.5 }]}
                onPress={handleSendFeedback}
                disabled={sendingFeedback || !feedback.trim()}
              >
                <Send size={16} color="#FFFFFF" />
                <Text style={styles.sendBtnText}>
                  {sendingFeedback ? 'Sending...' : 'Send to Community Team'}
                </Text>
              </TouchableOpacity>
            </>
          )}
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
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.dark,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.gray,
    fontWeight: '600',
    marginTop: 2,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: SPACING.lg,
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
    gap: SPACING.md,
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.orangeLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FA7B17',
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.dark,
    lineHeight: 22,
    marginTop: 2,
  },
  cardDesc: {
    fontSize: 13,
    color: COLORS.gray,
    lineHeight: 18,
  },
  pollOptionsContainer: {
    gap: SPACING.sm,
  },
  pollOptionButton: {
    position: 'relative',
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
    overflow: 'hidden',
  },
  pollOptionSelected: {
    borderColor: COLORS.primaryDark,
  },
  pollFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    backgroundColor: '#E2E8F0',
  },
  pollOptionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 1,
  },
  pollOptionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.dark,
    flex: 1,
  },
  percentageText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.dark,
    marginLeft: SPACING.sm,
  },
  voteFooterText: {
    fontSize: 12,
    color: COLORS.grayLight,
    fontWeight: '600',
    textAlign: 'center',
  },
  section: {
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.dark,
  },
  eventCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    ...SHADOWS.sm,
  },
  eventTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 4,
  },
  eventTagText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  eventTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.dark,
  },
  eventDate: {
    fontSize: 12,
    color: COLORS.gray,
    fontWeight: '600',
  },
  eventDesc: {
    fontSize: 12,
    color: COLORS.gray,
    lineHeight: 16,
    marginTop: 4,
  },
  textArea: {
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: SPACING.md,
    fontSize: 14,
    color: COLORS.dark,
    textAlignVertical: 'top',
    minHeight: 80,
  },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.dark,
    borderRadius: 14,
    paddingVertical: 12,
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.greenLight,
    padding: SPACING.md,
    borderRadius: 12,
  },
  successText: {
    color: COLORS.greenDark,
    fontSize: 13,
    fontWeight: '700',
  },
});
