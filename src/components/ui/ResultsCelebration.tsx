import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Award, Sparkles, Star, Target, Trophy } from 'lucide-react-native';
import { Text } from '@/components/AppText';
import { COLORS, SHADOWS, TABULAR_NUMS } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { SunburstRays } from './SunburstRays';

export function ResultsCelebration({
  title,
  message,
  score,
  xp,
  accuracy,
  leveledUp = false,
  newLevel,
}: {
  title: string;
  message: string;
  score: number;
  xp: number;
  accuracy?: number;
  leveledUp?: boolean;
  newLevel?: number;
}) {
  const reduceMotion = useReducedMotion();
  const [displayScore, setDisplayScore] = useState(reduceMotion ? score : 0);
  const starScales = useRef([
    new Animated.Value(reduceMotion ? 1 : 0.3),
    new Animated.Value(reduceMotion ? 1 : 0.3),
    new Animated.Value(reduceMotion ? 1 : 0.3),
  ]).current;

  const starsEarned = accuracy === undefined
    ? 3
    : accuracy >= 85
      ? 3
      : accuracy >= 55
        ? 2
        : accuracy > 0
          ? 1
          : 0;
  const isWin = accuracy === undefined || accuracy >= 70;

  useEffect(() => {
    if (reduceMotion) {
      setDisplayScore(score);
      starScales.forEach((v) => v.setValue(1));
      return undefined;
    }

    // Smooth count-up score animation
    const duration = 680;
    const start = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - (1 - progress) * (1 - progress);
      setDisplayScore(Math.round(score * eased));
      if (progress >= 1) clearInterval(timer);
    }, 24);

    // Pop stars in sequence
    const anims = starScales.map((val, idx) =>
      Animated.sequence([
        Animated.delay(140 + idx * 130),
        Animated.spring(val, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
      ]),
    );
    anims.forEach((a) => a.start());

    return () => {
      clearInterval(timer);
      anims.forEach((a) => a.stop());
    };
  }, [reduceMotion, score, starScales]);

  return (
    <View style={styles.wrap}>
      <View style={styles.trophyStage}>
        <SunburstRays
          size={170}
          color={isWin ? 'rgba(245, 184, 65, 0.22)' : 'rgba(201, 42, 55, 0.08)'}
          rays={12}
        />
        <View style={[styles.trophyCircle, isWin && styles.trophyCircleWin]}>
          {isWin
            ? <Trophy size={36} color={COLORS.goldDark} strokeWidth={2.2} />
            : <Target size={36} color={COLORS.primaryDark} strokeWidth={2.2} />}
        </View>
      </View>

      {accuracy !== undefined && (
        <View style={styles.starsRow} accessibilityLabel={`${starsEarned} of 3 stars`}>
          {[0, 1, 2].map((index) => {
            const filled = index < starsEarned;
            return (
              <Animated.View
                key={index}
                style={{
                  transform: [
                    { scale: starScales[index] },
                    { translateY: index === 1 ? -6 : 0 },
                  ],
                }}
              >
                <Star
                  size={index === 1 ? 34 : 26}
                  color={filled ? COLORS.gold : COLORS.borderDark}
                  fill={filled ? COLORS.gold : 'transparent'}
                  strokeWidth={2.2}
                />
              </Animated.View>
            );
          })}
        </View>
      )}

      {leveledUp && (
        <View style={styles.levelUpPill}>
          <Sparkles size={14} color={COLORS.white} />
          <Text style={styles.levelUpText}>
            LEVEL UP{newLevel ? ` · LEVEL ${newLevel}` : ''}!
          </Text>
        </View>
      )}

      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>

      <View style={styles.scoreCard}>
        <Text style={styles.scoreLabel}>FINAL SCORE</Text>
        <Text style={styles.scoreValue}>{displayScore.toLocaleString()}</Text>
        <View style={styles.xpPill}>
          <Award size={14} color={COLORS.goldDark} />
          <Text style={styles.xpText}>+{xp} Play Along XP</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  trophyStage: {
    width: 140,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trophyCircle: {
    width: 78,
    height: 78,
    borderRadius: 28,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: COLORS.primaryBorder,
    borderBottomColor: '#E3A7AE',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.md,
  },
  trophyCircleWin: {
    backgroundColor: COLORS.goldLight,
    borderColor: COLORS.gold,
    borderBottomColor: '#C9901A',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  levelUpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    ...SHADOWS.sm,
  },
  levelUpText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  title: {
    color: COLORS.dark,
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  message: {
    maxWidth: 420,
    color: COLORS.gray,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  scoreCard: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderBottomWidth: 4,
    borderColor: COLORS.primaryBorder,
    borderBottomColor: '#E4B2B8',
    borderRadius: 22,
    paddingVertical: 20,
    paddingHorizontal: 22,
    marginTop: 6,
    ...SHADOWS.sm,
  },
  scoreLabel: {
    color: COLORS.gray,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  scoreValue: {
    color: COLORS.dark,
    fontSize: 46,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: -1.2,
    ...TABULAR_NUMS,
  },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.goldLight,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 8,
  },
  xpText: {
    color: COLORS.goldDark,
    fontSize: 12,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
});
