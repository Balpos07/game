import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '@/components/AppText';
import { useRouter } from 'expo-router';
import { Lock, Play } from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { GAME_CATALOG, GAME_CATEGORIES, GAME_FORMATS, type GameCategory, type GameDifficulty } from '@/data/games';
import { useQuestionBank } from '@/hooks/useQuestionBank';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useQuizStore } from '@/store/useQuizStore';

type DifficultyFilter = GameDifficulty | 'all';

export default function GamesScreen() {
  const router = useRouter();
  const { questions, ready, error: questionError } = useQuestionBank();
  const { playClick } = useSoundEffects();
  const { startQuiz } = useQuizStore();
  const [category, setCategory] = useState<GameCategory | 'all'>('all');
  const [format, setFormat] = useState<(typeof GAME_FORMATS)[number]['id']>('all');
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('all');

  const games = useMemo(() => GAME_CATALOG.filter(game => (
    (category === 'all' || game.categories.includes(category))
    && (format === 'all' || game.format === format)
    && (difficulty === 'all' || game.difficulty === difficulty)
  )), [category, format, difficulty]);

  const startTrivia = () => {
    if (!ready) return;
    const shuffledQuestions = [...questions].sort(() => Math.random() - 0.5).slice(0, 10);
    if (shuffledQuestions.length === 0) return;
    playClick();
    startQuiz(shuffledQuestions);
    router.push('/quiz');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Game Library</Text>
        <Text style={styles.headerSubtitle}>Pick a way to think, play and unpack.</Text>
      </View>
      {questionError && (
        <View accessibilityRole="alert" style={styles.questionWarning}>
          <Text style={styles.questionWarningText}>{questionError}</Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.filterTitle}>Categories</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <FilterPill label="Everything" selected={category === 'all'} onPress={() => setCategory('all')} />
          {GAME_CATEGORIES.map(item => (
            <FilterPill
              key={item.id}
              label={item.label}
              selected={category === item.id}
              onPress={() => setCategory(item.id)}
            />
          ))}
        </ScrollView>

        <Text style={styles.filterTitle}>Game format</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {GAME_FORMATS.map(item => (
            <FilterPill
              key={item.id}
              label={item.label}
              selected={format === item.id}
              onPress={() => setFormat(item.id)}
            />
          ))}
        </ScrollView>

        <Text style={styles.filterTitle}>Difficulty</Text>
        <View style={styles.difficultyRow}>
          {(['all', 'easy', 'medium', 'hard'] as const).map(item => (
            <FilterPill
              key={item}
              label={item === 'all' ? 'Any' : item}
              selected={difficulty === item}
              onPress={() => setDifficulty(item)}
            />
          ))}
        </View>

        <View style={styles.gamesHeading}>
          <Text style={styles.sectionTitle}>All games</Text>
          <Text style={styles.countText}>{games.length}</Text>
        </View>

        {games.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No games match those filters</Text>
            <Text style={styles.emptyText}>Try another category, format or difficulty.</Text>
          </View>
        ) : games.map(game => {
          const canPlay = game.available && ready;
          return (
            <View key={game.id} style={[styles.gameCard, !game.available && styles.comingSoonCard]}>
              <View style={styles.gameIcon}>
                <Text style={styles.gameEmoji}>{game.emoji}</Text>
              </View>
              <View style={styles.gameCopy}>
                <View style={styles.gameTitleRow}>
                  <Text style={styles.gameTitle}>{game.title}</Text>
                  {!game.available && (
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>COMING SOON</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.gameDescription}>{game.description}</Text>
                <Text style={styles.gameMeta}>
                  {game.format.replaceAll('-', ' ')} · {game.difficulty} · {game.duration}
                </Text>
              </View>
              {canPlay ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${game.title}`}
                  style={styles.playButton}
                  onPress={() => {
                    if (game.id === 'trivia-sprint') {
                      startTrivia();
                    } else {
                      playClick();
                      router.push({ pathname: '/games/[mode]', params: { mode: game.id } });
                    }
                  }}
                >
                  <Play size={18} color={COLORS.white} fill={COLORS.white} />
                </TouchableOpacity>
              ) : (
                <View style={styles.lockIcon}>
                  <Lock size={16} color={COLORS.gray} />
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

function FilterPill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.filterPill, selected && styles.filterPillSelected]}
      onPress={onPress}
    >
      <Text style={[styles.filterText, selected && styles.filterTextSelected]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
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
  headerSubtitle: { marginTop: 4, fontSize: 13, color: COLORS.gray, fontWeight: '600' },
  questionWarning: { backgroundColor: COLORS.orangeLight, borderBottomWidth: 1, borderBottomColor: COLORS.orange, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm },
  questionWarningText: { color: COLORS.dark, fontSize: 11, lineHeight: 16 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 40, gap: 14, backgroundColor: COLORS.background },
  filterTitle: { fontSize: 13, fontWeight: '900', color: COLORS.dark, marginTop: 2 },
  filterRow: { gap: SPACING.sm, paddingVertical: 2 },
  difficultyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  filterPill: {
    minHeight: 34,
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
  },
  filterPillSelected: { backgroundColor: COLORS.dark, borderColor: COLORS.dark },
  filterText: { color: COLORS.dark, fontSize: 12, fontWeight: '700', textTransform: 'capitalize' },
  filterTextSelected: { color: COLORS.white },
  gamesHeading: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.sm },
  sectionTitle: { fontSize: 17, fontWeight: '900', color: COLORS.dark },
  countText: {
    overflow: 'hidden',
    backgroundColor: COLORS.blueLight,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    color: COLORS.blueDark,
    fontSize: 11,
    fontWeight: '800',
  },
  gameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: SPACING.md,
    ...SHADOWS.sm,
  },
  comingSoonCard: { opacity: 0.78 },
  gameIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 15,
  },
  gameEmoji: { fontSize: 25 },
  gameCopy: { flex: 1, gap: 3 },
  gameTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SPACING.sm },
  gameTitle: { fontSize: 14, fontWeight: '900', color: COLORS.dark },
  statusPill: {
    backgroundColor: COLORS.borderLight,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: { fontSize: 8, fontWeight: '900', color: COLORS.gray, letterSpacing: 0.4 },
  gameDescription: { color: COLORS.gray, fontSize: 11, lineHeight: 16 },
  gameMeta: { color: COLORS.blueDark, fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  playButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 13,
  },
  lockIcon: { width: 38, alignItems: 'center' },
  emptyState: {
    alignItems: 'center',
    gap: SPACING.xs,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: SPACING.xl,
  },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: COLORS.dark },
  emptyText: { fontSize: 12, color: COLORS.gray, textAlign: 'center' },
});
