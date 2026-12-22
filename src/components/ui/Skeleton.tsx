import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { COLORS } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export function SkeletonBlock({
  width = '100%',
  height = 14,
  borderRadius = 8,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(reduceMotion ? 0.65 : 0.45)).current;

  useEffect(() => {
    if (reduceMotion) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: COLORS.border,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function LeaderboardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading leaderboard"
      style={styles.list}
    >
      {Array.from({ length: rows }, (_, idx) => (
        <View key={idx} style={[styles.row, idx < rows - 1 && styles.rowDivider]}>
          <SkeletonBlock width={30} height={30} borderRadius={15} />
          <View style={styles.copy}>
            <SkeletonBlock width={`${56 + (idx % 2) * 18}%`} height={13} />
            <SkeletonBlock width="32%" height={10} />
          </View>
          <SkeletonBlock width={54} height={14} borderRadius={7} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  copy: {
    flex: 1,
    gap: 6,
  },
});
