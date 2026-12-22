import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '@/components/AppText';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, Lock, Play, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { COLORS, LAYOUT, SHADOWS, SPACING } from '@/constants/theme';
import { GameIcon, SunburstRays } from '@/components/ui';

const FEATURED_POSTER_IDS = ['trivia-sprint', 'who-am-i', 'is-it-biblical', 'bible-a-z'] as const;

const POSTER_THEMES: Record<string, { bg: string; lip: string; pillBg: string }> = {
  'trivia-sprint': { bg: '#1B4B9A', lip: '#12326B', pillBg: 'rgba(255,255,255,0.18)' },
  'who-am-i': { bg: '#5830A8', lip: '#3B1F74', pillBg: 'rgba(255,255,255,0.18)' },
  'is-it-biblical': { bg: '#A62330', lip: '#721620', pillBg: 'rgba(255,255,255,0.18)' },
  'bible-a-z': { bg: '#176640', lip: '#0E432A', pillBg: 'rgba(255,255,255,0.18)' },
};
import { GAME_CATALOG, GAME_CATEGORIES, GAME_FORMATS, type GameCategory, type GameDifficulty } from '@/data/games';
import { useQuestionBank } from '@/hooks/useQuestionBank';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { useQuizStore } from '@/store/useQuizStore';

type DifficultyFilter = GameDifficulty | 'all';

function getGameTone(game: (typeof GAME_CATALOG)[number]) {
  const category = game.categories[0];
  if (category === 'faith' || category === 'bible') {
    return { background: COLORS.purpleLight, accent: '#6D42C7' };
  }
  if (category === 'culture' || category === 'history') {
    return { background: COLORS.orangeLight, accent: '#B85D14' };
  }
  if (category === 'technology' || category === 'general') {
    return { background: COLORS.blueLight, accent: COLORS.blueDark };
  }
  if (category === 'relationships') {
    return { background: COLORS.greenLight, accent: COLORS.greenDark };
  }
  return { background: COLORS.primaryLight, accent: COLORS.primary };
}

export default function GamesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isCompact = width < 420;
  const isWide = width >= LAYOUT.desktopBreakpoint;
  const { questions, ready, error: questionError } = useQuestionBank();
  const { playClick } = useSoundEffects();
  const { startQuiz } = useQuizStore();
  const [category, setCategory] = useState<GameCategory | 'all'>('all');
  const [format, setFormat] = useState<(typeof GAME_FORMATS)[number]['id']>('all');
  const [difficulty, setDifficulty] = useState<DifficultyFilter>('all');
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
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
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <View style={[styles.header, isCompact && styles.headerCompact, isWide && styles.wideContainer]}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerCopy}>
            <Text style={styles.headerEyebrow}>PLAY &amp; DISCOVER</Text>
            <Text style={[styles.headerTitle, isCompact && styles.headerTitleCompact]}>Game Library</Text>
            <Text style={styles.headerSubtitle}>Pick a way to think, play and unpack.</Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{GAME_CATALOG.filter(g => g.available).length} ready</Text>
          </View>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, isCompact && styles.contentCompact, isWide && styles.wideContainer]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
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
        <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
          <Search size={18} color={searchFocused ? COLORS.primaryDark : COLORS.gray} />
          <TextInput
            accessibilityLabel="Search games"
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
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
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
        >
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
              <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
        >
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

        {!hasFilters && ready && (
          <View style={styles.featuredSection}>
            <Text style={styles.sectionTitle}>Featured games</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.posterScroll}
              contentContainerStyle={styles.posterRow}
            >
              {FEATURED_POSTER_IDS.map(id => {
                const game = GAME_CATALOG.find(item => item.id === id);
                if (!game) return null;
                const theme = POSTER_THEMES[id];
                return (
                  <TouchableOpacity
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={`Play featured game ${game.title}`}
                    activeOpacity={0.86}
                    style={[
                      styles.posterCard,
                      { backgroundColor: theme.bg, borderBottomColor: theme.lip },
                    ]}
                    onPress={() => {
                      if (game.id === 'trivia-sprint') {
                        startTrivia();
                      } else {
                        playClick();
                        router.push({ pathname: '/games/[mode]', params: { mode: game.id } });
                      }
                    }}
                  >
                    <SunburstRays size={160} color="rgba(255,255,255,0.08)" rays={10} style={styles.posterRays} />
                    <View style={styles.posterTop}>
                      <GameIcon id={game.id} size={40} iconSize={20} inverted />
                      <View style={[styles.posterPill, { backgroundColor: theme.pillBg }]}>
                        <Text style={styles.posterPillText}>{game.duration}</Text>
                      </View>
                    </View>
                    <Text style={styles.posterTitle} numberOfLines={1}>{game.title}</Text>
                    <Text style={styles.posterDesc} numberOfLines={2}>{game.description}</Text>
                    <View style={styles.posterPlayRow}>
                      <Play size={13} color={COLORS.white} fill={COLORS.white} />
                      <Text style={styles.posterPlayText}>Play now</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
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
        ) : (
          <View style={[styles.gamesGrid, isWide && styles.gamesGridWide]}>
            {games.map(game => {
              const canPlay = game.available && ready;
              const tone = getGameTone(game);
              return (
                <View
                  key={game.id}
                  style={[
                    styles.gameCard,
                    isWide && styles.gameCardWide,
                    { borderLeftColor: tone.accent },
                    !game.available && styles.comingSoonCard,
                  ]}
                >
                  <GameIcon id={game.id} size={48} />
                  <View style={styles.gameCopy}>
                    <View style={styles.gameTitleRow}>
                      <Text style={styles.gameTitle} numberOfLines={1}>{game.title}</Text>
                      {!game.available && (
                        <View style={styles.statusPill}>
                          <Text style={styles.statusText}>SOON</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.gameDescription} numberOfLines={2}>{game.description}</Text>
                    <View style={styles.gameMetaRow}>
                      <Text style={[styles.gameMetaTag, { color: tone.accent, backgroundColor: tone.background }]}>
                        {game.format.replaceAll('-', ' ')}
                      </Text>
                      <Text style={styles.gameMeta}>
                        {game.difficulty} · {game.duration}
                      </Text>
                    </View>
                  </View>
                  {canPlay ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Play ${game.title}`}
                      activeOpacity={0.85}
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
                      <Play size={17} color={COLORS.white} fill={COLORS.white} />
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.lockIcon}>
                      <Lock size={16} color={COLORS.gray} />
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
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
  headerCompact: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerCopy: { flex: 1, minWidth: 0 },
  headerEyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.3, color: COLORS.primaryDark },
  headerTitle: { marginTop: 2, fontSize: 24, lineHeight: 30, fontWeight: '700', color: COLORS.dark, letterSpacing: -0.3 },
  headerTitleCompact: { fontSize: 22, lineHeight: 27 },
  headerSubtitle: { marginTop: 2, fontSize: 13, color: COLORS.gray, fontWeight: '500' },
  countBadge: { backgroundColor: COLORS.primaryLight, borderWidth: 1, borderColor: COLORS.primaryBorder, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  countBadgeText: { color: COLORS.primaryDark, fontSize: 11, fontWeight: '700' },
  questionWarning: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: COLORS.greenLight, borderWidth: 1, borderColor: COLORS.greenBorder, borderRadius: 14, padding: 13 },
  questionLoading: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, backgroundColor: COLORS.surface, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border },
  questionLoadingText: { color: COLORS.gray, fontSize: 12 },
  offlineMark: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface, borderRadius: 9 },
  offlineMarkText: { color: COLORS.greenDark, fontSize: 15, fontWeight: '700' },
  warningCopy: { flex: 1, gap: 2 },
  warningTitle: { color: COLORS.greenDark, fontSize: 12, fontWeight: '700' },
  questionWarningText: { color: '#3E5E4B', fontSize: 11, lineHeight: 16 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 12, backgroundColor: COLORS.background, flexGrow: 1 },
  contentCompact: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24 },
  searchBox: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 15,
    ...SHADOWS.sm,
  },
  searchBoxFocused: {
    borderColor: COLORS.primary,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    color: COLORS.dark,
    fontSize: 14,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as object) : {}),
  },
  clearSearchButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: COLORS.background },
  filterHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm, marginTop: 4 },
  filterTitle: { fontSize: 14, fontWeight: '700', color: COLORS.dark },
  filterToggle: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, borderRadius: 11, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  filterToggleActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primaryBorder },
  filterToggleText: { color: COLORS.gray, fontSize: 12, fontWeight: '600' },
  filterToggleTextActive: { color: COLORS.primaryDark },
  advancedFilters: { gap: SPACING.md, padding: SPACING.lg, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, borderRadius: 18, ...SHADOWS.sm },
  filterGroup: { gap: SPACING.sm },
  filterGroupTitle: { color: COLORS.dark, fontSize: 12, fontWeight: '700' },
  filterScroll: { flexGrow: 0, flexShrink: 0 },
  filterRow: { gap: SPACING.sm, paddingVertical: 2, alignItems: 'center' },
  difficultyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  filterPill: {
    height: 36,
    alignSelf: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 14,
  },
  filterPillSelected: { backgroundColor: COLORS.dark, borderColor: COLORS.dark },
  filterText: { color: COLORS.slate, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  filterTextSelected: { color: COLORS.white },
  featuredSection: {
    gap: 10,
    marginTop: 6,
  },
  posterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  posterRow: {
    gap: 12,
    paddingBottom: 4,
  },
  posterCard: {
    width: 224,
    overflow: 'hidden',
    position: 'relative',
    borderRadius: 20,
    borderBottomWidth: 4,
    padding: 15,
    gap: 8,
    ...SHADOWS.md,
  },
  posterRays: {
    top: -40,
    right: -40,
  },
  posterTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  posterPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  posterPillText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },
  posterTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  posterDesc: {
    color: 'rgba(255,255,255,0.84)',
    fontSize: 12,
    lineHeight: 16,
  },
  posterPlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  posterPlayText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  gamesHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm, marginTop: 8 },
  gamesHeadingCopy: { flex: 1 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.dark, letterSpacing: -0.2 },
  resultsText: { marginTop: 2, color: COLORS.gray, fontSize: 12 },
  clearFiltersButton: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 11, backgroundColor: COLORS.primaryLight },
  clearFiltersText: { color: COLORS.primaryDark, fontSize: 12, fontWeight: '700' },
  wideContainer: {
    maxWidth: LAYOUT.wideMaxWidth,
  },
  gamesGrid: {
    gap: 12,
  },
  gamesGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  gameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderBottomWidth: 3,
    borderLeftWidth: 4,
    borderColor: COLORS.border,
    borderBottomColor: COLORS.borderDark,
    borderRadius: 18,
    padding: 14,
    ...SHADOWS.sm,
  },
  gameCardWide: {
    width: '49%',
  },
  comingSoonCard: { opacity: 0.72 },
  gameIcon: {
    width: 48,
    height: 48,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  gameEmoji: { fontSize: 24 },
  gameCopy: { flex: 1, minWidth: 0, gap: 4 },
  gameTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gameTitle: { flexShrink: 1, fontSize: 15, lineHeight: 20, fontWeight: '700', color: COLORS.dark },
  statusPill: {
    backgroundColor: COLORS.borderLight,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: { fontSize: 9, fontWeight: '700', color: COLORS.gray, letterSpacing: 0.5 },
  gameDescription: { color: COLORS.gray, fontSize: 12, lineHeight: 17 },
  gameMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  gameMetaTag: { fontSize: 10, fontWeight: '700', textTransform: 'capitalize', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  gameMeta: { color: COLORS.gray, fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  playButton: {
    width: 44,
    height: 44,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0,0,0,0.24)',
    ...SHADOWS.sm,
  },
  lockIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.borderLight, borderRadius: 13 },
  emptyState: {
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xxl,
    marginTop: 4,
  },
  emptyIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.borderLight, borderRadius: 16 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.dark },
  emptyText: { fontSize: 12, color: COLORS.gray, textAlign: 'center', lineHeight: 18 },
  resetButton: { minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, backgroundColor: COLORS.dark, borderRadius: 12, marginTop: 6 },
  resetButtonText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
});
