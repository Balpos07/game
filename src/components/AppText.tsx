import React from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { FONT_FAMILY } from '@/constants/theme';

export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[{ fontFamily: FONT_FAMILY }, style]} />;
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <NativeTextInput {...props} style={[{ fontFamily: FONT_FAMILY }, style]} />;
}
