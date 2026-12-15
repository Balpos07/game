import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/AppText';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, Lock, Play, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { COLORS, SHADOWS, SPACING } from '@/constants/theme';
import { GAME_CATALOG, GAME_CATEGORIES, GAME_FORMATS, type GameCategory, type GameDifficulty } from '@/data/games';
import { useQuestionBank } from '@/hooks/useQuestionBank';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useQuizStore } from '@/store/useQuizStore';

type DifficultyFilter = GameDifficulty | 'all';

function getGameTone(game: (typeof GAME_CATALOG)[number]) {
  const category = game.categories[0];
  if (category === 'faith' || category === 'bible') {
    return { background: '#F3EEFF', accent: '#7252B5' };
  }
  if (category === 'culture' || category === 'history') {
    return { background: '#FFF3E5', accent: '#B86B20' };
  }
  if (category === 'technology' || category === 'general') {
    return { background: '#EAF3FF', accent: '#3972BA' };
  }
  if (category === 'relationships') {
    return { background: '#EAF7F0', accent: '#36815A' };
  }
  return { background: '#FFF0F1', accent: COLORS.primary };
}

export default function GamesScreen() {
  const router = useRouter();
  const { questions, ready, error: questionError } = useQuestionBank();
  const { playClick } = useSoundEffects();
  const { startQuiz } = useQuizStore();
  const [category, setCategory] = useState<GameCategory | 'all'>('all');
  const [format, setFormat] = useState<(typeof GAME_FORMATS)[number]['id']>('all');
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('all');
  const [search, setSearch] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const searchTerm = search.trim().toLowerCase().replace(/[-_]/g, ' ');

  const games = useMemo(() => GAME_CATALOG.filter(game => (
    (category === 'all' || game.categories.includes(category))
    && (format === 'all' || game.format === format)
    && (difficulty === 'all' || game.difficulty === difficulty)
    && (
      !searchTerm
      || [
        game.title,
        game.description,
        game.format,
        game.difficulty,
        ...game.categories,
      ].some(value => value.toLowerCase().replace(/[-_]/g, ' ').includes(searchTerm))
    )
  )), [category, format, difficulty, searchTerm]);
  const activeFilterCount = Number(category !== 'all')
    + Number(format !== 'all')
    + Number(difficulty !== 'all')
    + Number(Boolean(search.trim()));
  const hasFilters = activeFilterCount > 0;

  const clearFilters = () => {
    setCategory('all');
    setFormat('all');
    setDifficulty('all');
    setSearch('');
  };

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
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!ready && !questionError && (
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Loading the game question pack"
            style={styles.questionLoading}
          >
            <ActivityIndicator size="small" color={COLORS.primaryDark} />
            <Text style={styles.questionLoadingText}>Getting the game library ready…</Text>
          </View>
        )}
        {questionError && (
          <View accessibilityRole="alert" style={styles.questionWarning}>
            <View style={styles.offlineMark}><Text style={styles.offlineMarkText}>✓</Text></View>
            <View style={styles.warningCopy}>
              <Text style={styles.warningTitle}>Ready to play offline</Text>
              <Text style={styles.questionWarningText}>{questionError}</Text>
            </View>
          </View>
        )}
        <View style={styles.searchBox}>
          <Search size={18} color={COLORS.gray} />
          <TextInput
            accessibilityLabel="Search games"
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search games, topics or formats"
            placeholderTextColor={COLORS.grayLight}
            returnKeyType="search"
            autoCorrect={false}
          />
          {search.length > 0 && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Clear game search"
              style={styles.clearSearchButton}
              onPress={() => setSearch('')}
            >
              <X size={16} color={COLORS.gray} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterHeading}>
          <Text style={styles.filterTitle}>Categories</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded: showAdvancedFilters }}
            accessibilityLabel={showAdvancedFilters ? 'Hide additional filters' : 'Show additional filters'}
            style={[styles.filterToggle, showAdvancedFilters && styles.filterToggleActive]}
            onPress={() => setShowAdvancedFilters(value => !value)}
          >
            <SlidersHorizontal size={15} color={showAdvancedFilters ? COLORS.primaryDark : COLORS.gray} />
            <Text style={[styles.filterToggleText, showAdvancedFilters && styles.filterToggleTextActive]}>
              Filters{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ''}
            </Text>
            {showAdvancedFilters
              ? <ChevronUp size={15} color={COLORS.gray} />
              : <ChevronDown size={15} color={COLORS.gray} />}
          </TouchableOpacity>
        </View>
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

        {showAdvancedFilters && (
          <View style={styles.advancedFilters}>
            <View style={styles.filterGroup}>
              <Text style={styles.filterGroupTitle}>Game format</Text>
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
            </View>
            <View style={styles.filterGroup}>
              <Text style={styles.filterGroupTitle}>Difficulty</Text>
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
            </View>
          </View>
        )}

        <View style={styles.gamesHeading}>
          <View style={styles.gamesHeadingCopy}>
            <Text style={styles.sectionTitle}>{hasFilters ? 'Matching games' : 'All games'}</Text>
            <Text style={styles.resultsText}>
              {games.length} {games.length === 1 ? 'game' : 'games'} to explore
            </Text>
          </View>
          {hasFilters && (
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.clearFiltersButton}
              onPress={clearFilters}
            >
              <Text style={styles.clearFiltersText}>Clear all</Text>
            </TouchableOpacity>
          )}
        </View>

        {games.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}><Lock size={19} color={COLORS.gray} /></View>
            <Text style={styles.emptyTitle}>No games found</Text>
            <Text style={styles.emptyText}>
              {search.trim()
                ? `No games match “${search.trim()}”. Try a different search or clear your filters.`
                : 'Try another category, format or difficulty.'}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.resetButton}
              onPress={clearFilters}
            >
              <Text style={styles.resetButtonText}>Reset search and filters</Text>
            </TouchableOpacity>
          </View>
        ) : games.map(game => {
          const canPlay = game.available && ready;
          const tone = getGameTone(game);
          return (
            <View key={game.id} style={[styles.gameCard, { borderLeftColor: tone.accent }, !game.available && styles.comingSoonCard]}>
              <View style={[styles.gameIcon, { backgroundColor: tone.background }]}>
                <Text style={styles.gameEmoji}>{game.emoji}</Text>
              </View>
              <View style={styles.gameCopy}>
                <View style={styles.gameTitleRow}>
                  <Text style={[styles.gameTitle, { color: tone.accent }]} numberOfLines={1}>{game.title}</Text>
                  {!game.available && (
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>COMING SOON</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.gameDescription} numberOfLines={2}>{game.description}</Text>
                <Text style={styles.gameMeta}>
                  {game.format.replaceAll('-', ' ')} · {game.difficulty} · {game.duration}
                </Text>
              </View>
              {canPlay ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`Play ${game.title}`}
                  style={[styles.playButton, { backgroundColor: tone.accent }]}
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
  questionWarning: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#F0F8F3', borderWidth: 1, borderColor: '#D5EBDD', borderRadius: 14, padding: 12 },
  questionLoading: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, backgroundColor: COLORS.surface, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border },
  questionLoadingText: { color: COLORS.gray, fontSize: 11 },
  offlineMark: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DFF1E5', borderRadius: 9 },
  offlineMarkText: { color: COLORS.greenDark, fontSize: 16, fontWeight: '900' },
  warningCopy: { flex: 1, gap: 2 },
  warningTitle: { color: COLORS.greenDark, fontSize: 12, fontWeight: '900' },
  questionWarningText: { color: '#476454', fontSize: 11, lineHeight: 16 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 88, gap: 13, backgroundColor: COLORS.background },
  searchBox: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 15,
    ...SHADOWS.sm,
  },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, color: COLORS.dark, fontSize: 13 },
  clearSearchButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: COLORS.background },
  filterHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm, marginTop: 2 },
  filterTitle: { fontSize: 14, fontWeight: '900', color: COLORS.dark },
  filterToggle: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, borderRadius: 11, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  filterToggleActive: { backgroundColor: COLORS.primaryLight, borderColor: '#F3D0D3' },
  filterToggleText: { color: COLORS.gray, fontSize: 11, fontWeight: '800' },
  filterToggleTextActive: { color: COLORS.primaryDark },
  advancedFilters: { gap: SPACING.md, padding: SPACING.md, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16 },
  filterGroup: { gap: SPACING.sm },
  filterGroupTitle: { color: COLORS.dark, fontSize: 12, fontWeight: '900' },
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
  gamesHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm, marginTop: SPACING.sm },
  gamesHeadingCopy: { flex: 1 },
  sectionTitle: { fontSize: 17, fontWeight: '900', color: COLORS.dark },
  resultsText: { marginTop: 2, color: COLORS.gray, fontSize: 11 },
  clearFiltersButton: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 11 },
  clearFiltersText: { color: COLORS.primaryDark, fontSize: 11, fontWeight: '900' },
  gameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: 11,
    ...SHADOWS.sm,
  },
  comingSoonCard: { opacity: 0.78 },
  gameIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 15,
  },
  gameEmoji: { fontSize: 25 },
  gameCopy: { flex: 1, gap: 3 },
  gameTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: SPACING.sm },
  gameTitle: { fontSize: 14, lineHeight: 18, fontWeight: '900', color: COLORS.dark },
  statusPill: {
    backgroundColor: COLORS.borderLight,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: { fontSize: 8, fontWeight: '900', color: COLORS.gray, letterSpacing: 0.4 },
  gameDescription: { color: COLORS.gray, fontSize: 11, lineHeight: 15 },
  gameMeta: { color: COLORS.blueDark, fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  playButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 13,
  },
  lockIcon: { width: 38, alignItems: 'center' },
  emptyState: {
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
  },
  emptyIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.borderLight, borderRadius: 15 },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: COLORS.dark },
  emptyText: { fontSize: 12, color: COLORS.gray, textAlign: 'center' },
  resetButton: { minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, backgroundColor: COLORS.dark, borderRadius: 12, marginTop: 4 },
  resetButtonText: { color: COLORS.white, fontSize: 12, fontWeight: '800' },
});
