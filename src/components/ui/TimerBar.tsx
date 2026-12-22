import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Clock } from 'lucide-react-native';
import { Text } from '@/components/AppText';
import { COLORS, TABULAR_NUMS } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export function TimerBar({
  timeLeft,
  totalTime,
  label,
}: {
  timeLeft: number;
  totalTime: number;
  label?: string;
}) {
  const reduceMotion = useReducedMotion();
  const safeTotal = Math.max(1, totalTime);
  const ratio = Math.max(0, Math.min(1, timeLeft / safeTotal));
  const animatedWidth = useRef(new Animated.Value(ratio)).current;

  useEffect(() => {
    if (reduceMotion) {
      animatedWidth.setValue(ratio);
      return undefined;
    }
    const anim = Animated.timing(animatedWidth, {
      toValue: ratio,
      duration: 280,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animatedWidth, ratio, reduceMotion]);

  const urgent = ratio <= 0.3 || timeLeft <= 4;
  const warning = !urgent && ratio <= 0.6;
  const barColor = urgent ? COLORS.red : warning ? COLORS.gold : COLORS.green;
  const pillBg = urgent ? COLORS.redLight : warning ? COLORS.goldLight : COLORS.greenLight;
  const pillBorder = urgent ? COLORS.redBorder : warning ? COLORS.goldBorder : COLORS.greenBorder;
  const pillText = urgent ? COLORS.redDark : warning ? COLORS.goldDark : COLORS.greenDark;

  const fillWidth = animatedWidth.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      accessibilityRole="timer"
      accessibilityLabel={`${timeLeft} seconds remaining`}
      accessibilityValue={{ min: 0, max: safeTotal, now: timeLeft }}
      style={styles.container}
    >
      <View style={styles.trackWrap}>
        <View style={styles.track}>
          <Animated.View style={[styles.fill, { width: fillWidth, backgroundColor: barColor }]} />
        </View>
        {label ? <Text style={styles.label}>{label}</Text> : null}
      </View>
      <View style={[styles.pill, { backgroundColor: pillBg, borderColor: pillBorder }]}>
        <Clock size={14} color={pillText} strokeWidth={2.4} />
        <Text style={[styles.time, { color: pillText }]}>{timeLeft}s</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  trackWrap: {
    flex: 1,
    gap: 4,
  },
  track: {
    height: 10,
    backgroundColor: COLORS.borderLight,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  label: {
    fontSize: 11,
    color: COLORS.gray,
    fontWeight: '600',
  },
  pill: {
    minWidth: 62,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  time: {
    fontSize: 13,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
});
