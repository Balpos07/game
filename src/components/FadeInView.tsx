import React, { useEffect, useRef, type ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export function FadeInView({
  children,
  delay = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    opacity.setValue(reduceMotion ? 1 : 0);
    if (reduceMotion) return undefined;
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: 220,
      delay,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, opacity, reduceMotion]);

  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}
