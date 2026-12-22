import React from 'react';
import {
  Platform,
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { FONTS } from '@/constants/theme';

function resolveFontFamily(weight?: TextStyle['fontWeight']): string {
  switch (String(weight ?? '400')) {
    case '100':
    case '200':
    case '300':
      return FONTS.light;
    case '500':
      return FONTS.medium;
    case '600':
      return FONTS.semiBold;
    case '700':
    case '800':
    case '900':
    case 'bold':
      return FONTS.bold;
    default:
      return FONTS.regular;
  }
}

function withResolvedFont(style: TextProps['style'] | TextInputProps['style']) {
  const flat = StyleSheet.flatten(style) ?? {};
  // Preserve explicit monospace / non-SpaceGrotesk overrides
  if (flat.fontFamily && !flat.fontFamily.startsWith('SpaceGrotesk_')) {
    return flat;
  }
  const fontFamily = flat.fontFamily && !flat.fontWeight
    ? flat.fontFamily
    : resolveFontFamily(flat.fontWeight);

  if (Platform.OS === 'web') {
    return { ...flat, fontFamily };
  }
  // On iOS/Android, remove fontWeight so the OS uses the exact loaded TTF weight
  // instead of synthesizing faux bold or falling back to system font.
  const { fontWeight: _unused, ...rest } = flat;
  return { ...rest, fontFamily };
}

export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={withResolvedFont(style)} />;
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <NativeTextInput {...props} style={withResolvedFont(style)} />;
}
