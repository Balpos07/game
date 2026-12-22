import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { Text } from '@/components/AppText';
import { COLORS, SHADOWS, TABULAR_NUMS } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export function ScorePopup({
  points,
  triggerKey,
}: {
  points: number | null;
  triggerKey: string | number;
}) {
  const reduceMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(8)).current;
  const scale = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    if (!points || points <= 0) {
      opacity.setValue(0);
      return undefined;
    }
    if (reduceMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      scale.setValue(1);
      return undefined;
    }
    opacity.setValue(0);
    translateY.setValue(12);
    scale.setValue(0.8);

    const anim = Animated.sequence([
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 140, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1.06, friction: 6, tension: 140, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -8, duration: 240, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, friction: 7, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -28, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 420, delay: 330, useNativeDriver: true }),
      ]),
    ]);
    anim.start();
    return () => anim.stop();
  }, [opacity, points, reduceMotion, scale, translateY, triggerKey]);

  if (!points || points <= 0) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.badge,
        {
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      <Text style={styles.text}>+{points}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: 16,
    top: -12,
    zIndex: 20,
    backgroundColor: COLORS.green,
    borderWidth: 2,
    borderColor: COLORS.white,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    ...SHADOWS.md,
  },
  text: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
});
