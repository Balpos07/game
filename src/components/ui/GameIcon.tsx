import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  Award,
  Ban,
  BookOpen,
  BookOpenCheck,
  Building2,
  Bus,
  CalendarCheck,
  Compass,
  Cpu,
  Crown,
  Flame,
  Gamepad2,
  HelpCircle,
  Landmark,
  Lightbulb,
  MessageSquareQuote,
  Mic,
  PenLine,
  Scale,
  ScrollText,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Swords,
  Target,
  Timer,
  Trophy,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { COLORS } from '@/constants/theme';

export type IconTone = {
  bg: string;
  fg: string;
  border: string;
};

const GAME_ICON_MAP: Record<string, { Icon: LucideIcon; tone: IconTone }> = {
  'trivia-sprint': {
    Icon: Zap,
    tone: { bg: COLORS.blueLight, fg: COLORS.blueDark, border: COLORS.blueBorder },
  },
  'who-am-i': {
    Icon: Search,
    tone: { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purpleBorder },
  },
  'is-it-biblical': {
    Icon: BookOpen,
    tone: { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purpleBorder },
  },
  'bible-or-bluff': {
    Icon: ShieldCheck,
    tone: { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purpleBorder },
  },
  'bible-a-z': {
    Icon: BookOpenCheck,
    tone: { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purpleBorder },
  },
  'no-yes-or-no': {
    Icon: Ban,
    tone: { bg: COLORS.greenLight, fg: COLORS.greenDark, border: COLORS.greenBorder },
  },
  'explain-in-30': {
    Icon: Mic,
    tone: { bg: COLORS.blueLight, fg: COLORS.blueDark, border: COLORS.blueBorder },
  },
  'complete-scripture': {
    Icon: ScrollText,
    tone: { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purpleBorder },
  },
  'what-would-you-do': {
    Icon: Scale,
    tone: { bg: COLORS.greenLight, fg: COLORS.greenDark, border: COLORS.greenBorder },
  },
  'ten-second-debate': {
    Icon: MessageSquareQuote,
    tone: { bg: COLORS.orangeLight, fg: COLORS.orange, border: COLORS.orangeBorder },
  },
  'quick-fire': {
    Icon: Zap,
    tone: { bg: COLORS.goldLight, fg: COLORS.goldDark, border: COLORS.goldBorder },
  },
  'would-you-rather': {
    Icon: HelpCircle,
    tone: { bg: COLORS.primaryLight, fg: COLORS.primaryDark, border: COLORS.primaryBorder },
  },
  'complete-the-statement': {
    Icon: PenLine,
    tone: { bg: COLORS.blueLight, fg: COLORS.blueDark, border: COLORS.blueBorder },
  },
  'fact-or-fiction': {
    Icon: ShieldCheck,
    tone: { bg: COLORS.blueLight, fg: COLORS.blueDark, border: COLORS.blueBorder },
  },
  'hot-takes': {
    Icon: Flame,
    tone: { bg: COLORS.orangeLight, fg: COLORS.orange, border: COLORS.orangeBorder },
  },
  'guess-the-word': {
    Icon: Lightbulb,
    tone: { bg: COLORS.goldLight, fg: COLORS.goldDark, border: COLORS.goldBorder },
  },
  'one-minute-challenge': {
    Icon: Timer,
    tone: { bg: COLORS.primaryLight, fg: COLORS.primaryDark, border: COLORS.primaryBorder },
  },
};

const ACHIEVEMENT_ICON_MAP: Record<string, { Icon: LucideIcon; tone: IconTone }> = {
  'first-game': {
    Icon: Target,
    tone: { bg: COLORS.blueLight, fg: COLORS.blueDark, border: COLORS.blueBorder },
  },
  'perfect-round': {
    Icon: Sparkles,
    tone: { bg: COLORS.goldLight, fg: COLORS.goldDark, border: COLORS.goldBorder },
  },
  'streak-master': {
    Icon: Flame,
    tone: { bg: COLORS.orangeLight, fg: COLORS.orange, border: COLORS.orangeBorder },
  },
  'bible-scholar': {
    Icon: Star,
    tone: { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purpleBorder },
  },
  'quick-thinker': {
    Icon: Crown,
    tone: { bg: COLORS.goldLight, fg: COLORS.goldDark, border: COLORS.goldBorder },
  },
  'consistency-champion': {
    Icon: Trophy,
    tone: { bg: COLORS.primaryLight, fg: COLORS.primaryDark, border: COLORS.primaryBorder },
  },
  'seven-day-streak': {
    Icon: CalendarCheck,
    tone: { bg: COLORS.greenLight, fg: COLORS.greenDark, border: COLORS.greenBorder },
  },
  explorer: {
    Icon: Compass,
    tone: { bg: COLORS.blueLight, fg: COLORS.blueDark, border: COLORS.blueBorder },
  },
  'challenge-master': {
    Icon: Swords,
    tone: { bg: COLORS.primaryLight, fg: COLORS.primaryDark, border: COLORS.primaryBorder },
  },
};

const LOCATION_ICON_MAP: Record<string, { Icon: LucideIcon; tone: IconTone }> = {
  'lagos-mainland': {
    Icon: Building2,
    tone: { bg: COLORS.greenLight, fg: COLORS.greenDark, border: COLORS.greenBorder },
  },
  'tech-yard': {
    Icon: Cpu,
    tone: { bg: COLORS.blueLight, fg: COLORS.blueDark, border: COLORS.blueBorder },
  },
  'open-road': {
    Icon: Bus,
    tone: { bg: COLORS.orangeLight, fg: COLORS.orange, border: COLORS.orangeBorder },
  },
  'history-square': {
    Icon: Landmark,
    tone: { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purpleBorder },
  },
};

const EVENT_ICON_MAP: Record<string, { Icon: LucideIcon; tone: IconTone }> = {
  'lagos-street-smarts': {
    Icon: Bus,
    tone: { bg: COLORS.blueLight, fg: COLORS.blueDark, border: COLORS.blueBorder },
  },
  'tech-hustle': {
    Icon: Zap,
    tone: { bg: COLORS.goldLight, fg: COLORS.goldDark, border: COLORS.goldBorder },
  },
  'stories-that-shaped-us': {
    Icon: ScrollText,
    tone: { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purpleBorder },
  },
  'first-day-in-lagos': {
    Icon: Building2,
    tone: { bg: COLORS.greenLight, fg: COLORS.greenDark, border: COLORS.greenBorder },
  },
  'build-something-new': {
    Icon: Wrench,
    tone: { bg: COLORS.blueLight, fg: COLORS.blueDark, border: COLORS.blueBorder },
  },
  'stories-beneath-the-city': {
    Icon: Landmark,
    tone: { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purpleBorder },
  },
};

const FALLBACK_ENTRY: { Icon: LucideIcon; tone: IconTone } = {
  Icon: Gamepad2,
  tone: { bg: COLORS.primaryLight, fg: COLORS.primaryDark, border: COLORS.primaryBorder },
};

export function getGameIconSpec(id: string) {
  return GAME_ICON_MAP[id] ?? FALLBACK_ENTRY;
}

type BadgeKind = 'game' | 'achievement' | 'location' | 'event';

export function GameIcon({
  id,
  kind = 'game',
  size = 46,
  iconSize,
  inverted = false,
  style,
}: {
  id: string;
  kind?: BadgeKind;
  size?: number;
  iconSize?: number;
  inverted?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const map = kind === 'achievement'
    ? ACHIEVEMENT_ICON_MAP
    : kind === 'location'
      ? LOCATION_ICON_MAP
      : kind === 'event'
        ? EVENT_ICON_MAP
        : GAME_ICON_MAP;
  const { Icon, tone } = map[id] ?? FALLBACK_ENTRY;
  const resolvedIconSize = iconSize ?? Math.round(size * 0.48);

  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.3),
          backgroundColor: inverted ? tone.fg : tone.bg,
          borderColor: inverted ? 'rgba(0,0,0,0.16)' : tone.border,
          borderBottomColor: inverted ? 'rgba(0,0,0,0.28)' : tone.border,
        },
        style,
      ]}
    >
      <Icon
        size={resolvedIconSize}
        color={inverted ? COLORS.white : tone.fg}
        strokeWidth={2.2}
      />
    </View>
  );
}

export function TrophyBadge({ rank, size = 40 }: { rank: 1 | 2 | 3; size?: number }) {
  const cfg = rank === 1
    ? { bg: COLORS.goldLight, fg: COLORS.goldDark, border: COLORS.gold, Icon: Crown }
    : rank === 2
      ? { bg: '#EEF1F6', fg: '#475569', border: '#94A3B8', Icon: Award }
      : { bg: COLORS.orangeLight, fg: '#9A4B11', border: '#DF9556', Icon: Award };
  const Icon = cfg.Icon;
  return (
    <View
      style={[
        styles.medal,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: cfg.bg,
          borderColor: cfg.border,
        },
      ]}
    >
      <Icon size={Math.round(size * 0.48)} color={cfg.fg} strokeWidth={2.3} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderBottomWidth: 3,
    flexShrink: 0,
  },
  medal: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    flexShrink: 0,
  },
});
