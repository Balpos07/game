import React, { useEffect, useRef, type ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export function ShakeView({
  trigger,
  children,
  style,
}: {
  trigger: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const translateX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!trigger || reduceMotion) return undefined;
    translateX.setValue(0);
    const anim = Animated.sequence([
      Animated.timing(translateX, { toValue: -9, duration: 48, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 9, duration: 56, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: -6, duration: 48, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 5, duration: 44, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [reduceMotion, translateX, trigger]);

  return (
    <Animated.View style={[style, { transform: [{ translateX }] }]}>
      {children}
    </Animated.View>
  );
}
