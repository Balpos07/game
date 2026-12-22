import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Clock3, HelpCircle, Play, Trophy } from 'lucide-react-native';
import { Text } from '@/components/AppText';
import { COLORS, SHADOWS, SPACING, TABULAR_NUMS } from '@/constants/theme';
import { GameButton } from './GameButton';
import { GameIcon } from './GameIcon';
import { SunburstRays } from './SunburstRays';

export function GameBriefingCard({
  gameId,
  title,
  subtitle,
  questionCount,
  secondsPerQuestion,
  personalBest,
  onStart,
  onCancel,
}: {
  gameId: string;
  title: string;
  subtitle: string;
  questionCount: number;
  secondsPerQuestion?: number | null;
  personalBest?: number;
  onStart: () => void;
  onCancel: () => void;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <SunburstRays size={220} color="rgba(255,255,255,0.06)" rays={14} style={styles.rays} />
        <View style={styles.badgeWrap}>
          <GameIcon id={gameId} size={64} iconSize={30} inverted />
        </View>
        <Text style={styles.eyebrow}>READY TO PLAY</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        <View style={styles.metaGrid}>
          <View style={styles.metaBox}>
            <HelpCircle size={16} color={COLORS.gold} />
            <Text style={styles.metaValue}>{questionCount}</Text>
            <Text style={styles.metaLabel}>Questions</Text>
          </View>
          {secondsPerQuestion ? (
            <View style={styles.metaBox}>
              <Clock3 size={16} color={COLORS.gold} />
              <Text style={styles.metaValue}>{secondsPerQuestion}s</Text>
              <Text style={styles.metaLabel}>Per Round</Text>
            </View>
          ) : null}
          {personalBest !== undefined && personalBest > 0 ? (
            <View style={styles.metaBox}>
              <Trophy size={16} color={COLORS.gold} />
              <Text style={styles.metaValue}>{personalBest.toLocaleString()}</Text>
              <Text style={styles.metaLabel}>Best</Text>
            </View>
          ) : null}
        </View>
      </View>

      <GameButton
        label="Start Round"
        variant="primary"
        leftIcon={<Play size={17} color={COLORS.white} fill={COLORS.white} />}
        onPress={onStart}
        style={styles.startBtn}
      />
      <GameButton
        label="Back to Games"
        variant="secondary"
        compact
        onPress={onCancel}
        style={styles.cancelBtn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    justifyContent: 'center',
    flexGrow: 1,
    gap: 14,
    paddingVertical: 16,
  },
  card: {
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    backgroundColor: COLORS.dark,
    borderRadius: 26,
    borderWidth: 1,
    borderBottomWidth: 4,
    borderColor: COLORS.darkBorder,
    borderBottomColor: '#0B0D14',
    padding: 26,
    gap: 8,
    ...SHADOWS.lg,
  },
  rays: {
    top: -40,
  },
  badgeWrap: {
    marginBottom: 8,
  },
  eyebrow: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  title: {
    color: COLORS.white,
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  subtitle: {
    color: '#CBD1DF',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 340,
  },
  metaGrid: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  metaBox: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 15,
    paddingVertical: 12,
    paddingHorizontal: SPACING.sm,
  },
  metaValue: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  metaLabel: {
    color: COLORS.darkMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  startBtn: {
    width: '100%',
  },
  cancelBtn: {
    width: '100%',
  },
});
