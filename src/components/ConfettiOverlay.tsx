import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Dimensions } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const { width, height } = Dimensions.get('window');

const CONFETTI_COLORS = ['#DE2B2B', '#0D0D11', '#FFFFFF', '#3186FF', '#1E8E3E', '#8430CE'];

type Particle = {
  x: number;
  animY: Animated.Value;
  animRotate: Animated.Value;
  animOpacity: Animated.Value;
  size: number;
  color: string;
};

export default function ConfettiOverlay({ active = true }: { active?: boolean }) {
  const reduceMotion = useReducedMotion();
  const particles = useRef<Particle[]>(
    Array.from({ length: 40 }).map(() => ({
      x: Math.random() * width,
      animY: new Animated.Value(-20),
      animRotate: new Animated.Value(0),
      animOpacity: new Animated.Value(1),
      size: Math.random() * 8 + 6,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    }))
  ).current;

  useEffect(() => {
    if (!active || reduceMotion) return;

    particles.forEach((p, i) => {
      p.animY.setValue(-20 - Math.random() * 50);
      p.animOpacity.setValue(1);
      p.animRotate.setValue(0);

      const delay = Math.random() * 400;
      const duration = 2000 + Math.random() * 1000;

      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(p.animY, {
            toValue: height + 50,
            duration,
            useNativeDriver: true,
          }),
          Animated.timing(p.animRotate, {
            toValue: 360 * (Math.random() > 0.5 ? 2 : -2),
            duration,
            useNativeDriver: true,
          }),
          Animated.timing(p.animOpacity, {
            toValue: 0,
            duration,
            delay: duration * 0.6,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    });
    return () => {
      particles.forEach(particle => {
        particle.animY.stopAnimation();
        particle.animRotate.stopAnimation();
        particle.animOpacity.stopAnimation();
      });
    };
  }, [active, particles, reduceMotion]);

  if (!active || reduceMotion) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p, index) => {
        const spin = p.animRotate.interpolate({
          inputRange: [-720, 720],
          outputRange: ['-720deg', '720deg'],
        });

        return (
          <Animated.View
            key={index}
            style={[
              styles.particle,
              {
                left: p.x,
                width: p.size,
                height: p.size * (index % 2 === 0 ? 1 : 1.6),
                backgroundColor: p.color,
                borderRadius: index % 3 === 0 ? p.size / 2 : 2,
                opacity: p.animOpacity,
                transform: [{ translateY: p.animY }, { rotate: spin }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  particle: {
    position: 'absolute',
    top: 0,
  },
});
