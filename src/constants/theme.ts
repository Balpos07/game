export const FONT_FAMILY = 'SpaceGrotesk_400Regular';

export const FONTS = {
  light: 'SpaceGrotesk_300Light',
  regular: 'SpaceGrotesk_400Regular',
  medium: 'SpaceGrotesk_500Medium',
  semiBold: 'SpaceGrotesk_600SemiBold',
  bold: 'SpaceGrotesk_700Bold',
} as const;

export const COLORS = {
  // Brand Accents
  primary: '#C92A37',
  primaryLight: '#FFF1F2',
  primaryBorder: '#F4C7CC',
  primaryDark: '#991B26',

  gold: '#F5B841',
  goldLight: '#FEF6DF',
  goldBorder: '#F2DC9A',
  goldDark: '#8F5907',

  blue: '#2B7CF6',
  blueLight: '#EBF3FF',
  blueBorder: '#C7DDFD',
  blueDark: '#1A5BC4',

  green: '#1E8E3E',
  greenLight: '#E8F6EC',
  greenBorder: '#B9E2C4',
  greenDark: '#136B2C',

  red: '#DC352C',
  redLight: '#FDECEC',
  redBorder: '#F8C5C2',
  redDark: '#A81E17',

  purple: '#7042C9',
  purpleLight: '#F2EDFD',
  purpleBorder: '#DDD1FA',

  orange: '#E26D10',
  orangeLight: '#FEF1E4',
  orangeBorder: '#F8D4B0',

  // Warm Editorial Stone Neutrals ("The Unpacking")
  dark: '#161923',
  darkSurface: '#222738',
  darkBorder: '#32384C',
  darkMuted: '#A8B0C2',
  slate: '#333A4A',
  gray: '#5E6575',
  grayLight: '#979EAE',
  border: '#E5E0D7',
  borderDark: '#D2CCC1',
  borderLight: '#F1EDE6',
  cardBg: '#FFFFFF',
  background: '#F6F4EF',
  surface: '#FFFFFF',
  white: '#FFFFFF',
  overlay: 'rgba(22, 25, 35, 0.56)',
};

export const RADIUS = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
};

export const LAYOUT = {
  maxWidth: 760,
  wideMaxWidth: 1060,
  desktopBreakpoint: 840,
  screenPadding: 20,
};

export const TABULAR_NUMS = {
  fontVariant: ['tabular-nums' as const],
};

export const SHADOWS = {
  sm: {
    shadowColor: '#161923',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#161923',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.09,
    shadowRadius: 14,
    elevation: 4,
  },
  lg: {
    shadowColor: '#161923',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 8,
  },
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};
