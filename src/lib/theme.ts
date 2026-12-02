import { Platform } from 'react-native';

/**
 * Identité visuelle RIDER MONTRÉAL
 * Noir profond + rouge vif, ambiance street / motocross.
 */
export const colors = {
  bg: '#08080A',
  bgElevated: '#0E0E12',
  surface: '#121217',
  surfaceAlt: '#181820',
  border: '#26262F',
  borderStrong: '#34343F',

  red: '#FF1E27',
  redBright: '#FF3B43',
  redDeep: '#B80F16',
  redSoft: 'rgba(255, 30, 39, 0.14)',
  redGlow: 'rgba(255, 30, 39, 0.35)',

  text: '#F6F6F8',
  textMuted: '#9C9CA8',
  textFaint: '#6C6C79',
  onRed: '#FFFFFF',

  success: '#2FD07B',
  warning: '#FFB020',
  danger: '#FF453A',
  info: '#4C9AFF',
} as const;

export const gradients = {
  screen: ['#08080A', '#0B0910', '#08080A'] as const,
  hero: ['#1C0609', '#10070B', '#08080A'] as const,
  card: ['#16161C', '#101015'] as const,
  red: ['#FF3B43', '#C4121A'] as const,
  redSubtle: ['rgba(255,30,39,0.20)', 'rgba(255,30,39,0.02)'] as const,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const fonts = {
  /** Titres : condensé, sportif */
  display: Platform.select({ ios: 'AvenirNextCondensed-Bold', android: 'sans-serif-condensed', default: 'system-ui' }),
  body: Platform.select({ ios: 'AvenirNext-Regular', android: 'sans-serif', default: 'system-ui' }),
  bodyMedium: Platform.select({ ios: 'AvenirNext-Medium', android: 'sans-serif-medium', default: 'system-ui' }),
  bodyBold: Platform.select({ ios: 'AvenirNext-DemiBold', android: 'sans-serif-medium', default: 'system-ui' }),
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
} as const;

export const shadow = {
  redGlow: Platform.select({
    web: { boxShadow: '0 8px 32px rgba(255,30,39,0.28)' } as object,
    default: {
      shadowColor: colors.red,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.35,
      shadowRadius: 18,
      elevation: 10,
    },
  }),
  card: Platform.select({
    web: { boxShadow: '0 10px 30px rgba(0,0,0,0.45)' } as object,
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.4,
      shadowRadius: 20,
      elevation: 6,
    },
  }),
};

export const layout = {
  maxWidth: 720,
  tabBarHeight: 62,
};
