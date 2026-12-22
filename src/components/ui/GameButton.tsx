import React, { useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Text } from '@/components/AppText';
import { COLORS, SHADOWS } from '@/constants/theme';
import * as Haptics from 'expo-haptics';

export type GameButtonVariant = 'primary' | 'dark' | 'secondary' | 'blue' | 'gold';

const VARIANTS: Record<GameButtonVariant, {
  bg: string;
  lip: string;
  border: string;
  text: string;
}> = {
  primary: {
    bg: COLORS.primary,
    lip: '#8F1923',
    border: '#A71E2A',
    text: COLORS.white,
  },
  dark: {
    bg: COLORS.dark,
    lip: '#07090D',
    border: '#0B0D14',
    text: COLORS.white,
  },
  secondary: {
    bg: COLORS.surface,
    lip: COLORS.borderDark,
    border: COLORS.border,
    text: COLORS.dark,
  },
  blue: {
    bg: COLORS.blue,
    lip: COLORS.blueDark,
    border: COLORS.blueDark,
    text: COLORS.white,
  },
  gold: {
    bg: COLORS.gold,
    lip: '#C48A18',
    border: '#D99E25',
    text: COLORS.dark,
  },
};

type GameButtonProps = Omit<PressableProps, 'style'> & {
  label?: string;
  variant?: GameButtonVariant;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  compact?: boolean;
  haptic?: boolean;
  children?: ReactNode;
};

export function GameButton({
  label,
  variant = 'primary',
  leftIcon,
  rightIcon,
  style,
  textStyle,
  compact = false,
  haptic = true,
  disabled,
  onPress,
  children,
  ...props
}: GameButtonProps) {
  const [pressed, setPressed] = useState(false);
  const v = VARIANTS[variant];
  const isPressed = pressed && !disabled;

  return (
    <Pressable
      {...props}
      accessibilityRole={props.accessibilityRole ?? 'button'}
      accessibilityState={{ disabled: Boolean(disabled), ...props.accessibilityState }}
      disabled={disabled}
      onPressIn={(event) => {
        setPressed(true);
        props.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        props.onPressOut?.(event);
      }}
      onPress={(event) => {
        if (haptic) {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        onPress?.(event);
      }}
      style={[
        styles.base,
        compact && styles.compact,
        {
          backgroundColor: v.bg,
          borderColor: v.border,
          borderBottomColor: v.lip,
          borderBottomWidth: isPressed ? 1 : 4,
          transform: [{ translateY: isPressed ? 2 : 0 }],
        },
        !disabled && !isPressed && variant !== 'secondary' && SHADOWS.sm,
        disabled && styles.disabled,
        style,
      ]}
    >
      {children ?? (
        <>
          {leftIcon}
          {label ? (
            <Text style={[styles.label, { color: v.text }, compact && styles.labelCompact, textStyle]}>
              {label}
            </Text>
          ) : null}
          {rightIcon}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: 15,
    borderWidth: 1,
    borderBottomWidth: 4,
  },
  compact: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
    textAlign: 'center',
    flexShrink: 1,
  },
  labelCompact: {
    fontSize: 13,
  },
  disabled: {
    opacity: 0.48,
  },
});
