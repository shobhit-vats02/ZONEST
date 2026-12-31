// ZONEST design tokens — the single source of truth for colour, type and
// spacing. Screens never hard-code hex values; they consume these tokens
// through useTheme() so dark/light/system theming stays consistent.

export type ColorSchemeName = 'light' | 'dark';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface ThemeColors {
  /** App background (deepest surface). */
  background: string;
  /** Standard card/sheet surface. */
  surface: string;
  /** Raised surface (inputs, chips, floating cards). */
  surfaceElevated: string;
  /** Overlay for pressed states / skeletons. */
  surfacePressed: string;
  /** Primary text. */
  text: string;
  /** Secondary text. */
  textMuted: string;
  /** Tertiary text / placeholders. */
  textFaint: string;
  /** Hairline borders and dividers. */
  border: string;
  borderStrong: string;
  /** Brand primary (electric cyan). */
  primary: string;
  /** Brand secondary (teal). */
  secondary: string;
  /** Accent violet used in gradients. */
  accent: string;
  /** Warm highlight, used sparingly (e.g. completion). */
  highlight: string;
  onPrimary: string;
  success: string;
  warning: string;
  error: string;
  errorSurface: string;
  successSurface: string;
  /** Shadow colour (RN shadows use opacity via this base). */
  shadow: string;
  /** Status-bar / navigation-bar style follows the scheme. */
  statusBar: 'light' | 'dark';
  /** Cursor / selection tint for inputs. */
  tint: string;
}

const brand = {
  primary: '#C6FF4D',
  secondary: '#B6F34A',
  accent: '#8FAE5B',
  highlight: '#FBBF24',
} as const;

export const gradientStops = {
  /** Deep cinematic hero surface. */
  hero: ['#05070A', '#0B1014', '#111820'] as const,
  /** Lime light with a cool platinum edge. */
  brand: [brand.primary, brand.secondary, '#E7FFAC'] as const,
  /** Restricted cyan-lime ambient wash for active surfaces. */
  ambient: ['#C6FF4D', '#77E6C3', '#89A8FF'] as const,
} as const;

export const darkColors: ThemeColors = {
  background: '#05070A',
  surface: '#0C1015',
  surfaceElevated: '#141A21',
  surfacePressed: '#1A232C',
  text: '#F5F7F2',
  textMuted: '#929AA5',
  textFaint: '#626B76',
  border: '#252D36',
  borderStrong: '#3B4652',
  ...brand,
  onPrimary: '#04202B',
  success: '#34D399',
  warning: '#FBBF24',
  error: '#FB7185',
  errorSurface: '#FB71851F',
  successSurface: '#34D3991F',
  shadow: '#000000',
  statusBar: 'light',
  tint: brand.primary,
};

export const lightColors: ThemeColors = {
  background: '#F4F7FA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfacePressed: '#E8EEF5',
  text: '#0B1220',
  textMuted: '#52627A',
  textFaint: '#8494AC',
  border: '#0B122014',
  borderStrong: '#0B12202E',
  ...brand,
  onPrimary: '#04202B',
  success: '#059669',
  warning: '#B45309',
  error: '#E11D48',
  errorSurface: '#E11D4814',
  successSurface: '#05966914',
  shadow: '#0B1220',
  statusBar: 'dark',
  tint: '#0891B2',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const fontFamily = {
  display: 'SpaceGrotesk_700',
  displayMedium: 'SpaceGrotesk_500',
  body: 'Manrope_400',
  bodyMedium: 'Manrope_500',
  bodySemibold: 'Manrope_600',
  bodyBold: 'Manrope_700',
  bodyExtrabold: 'Manrope_800',
} as const;

export interface TypographyVariant {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
}

export const typography: Record<
  | 'displayLarge'
  | 'display'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyMedium'
  | 'caption'
  | 'label'
  | 'button',
  TypographyVariant
> = {
  displayLarge: { fontFamily: fontFamily.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.5 },
  display: { fontFamily: fontFamily.display, fontSize: 32, lineHeight: 37, letterSpacing: -0.4 },
  heading: { fontFamily: fontFamily.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.2 },
  subheading: { fontFamily: fontFamily.bodyExtrabold, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: fontFamily.body, fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontFamily: fontFamily.bodyMedium, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fontFamily.bodyMedium, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fontFamily.bodyBold, fontSize: 13, lineHeight: 17, letterSpacing: 0.2 },
  button: { fontFamily: fontFamily.bodyExtrabold, fontSize: 16, lineHeight: 20, letterSpacing: 0.1 },
};

export const elevation = {
  card: {
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  floating: {
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;

/** Minimum accessible touch target (Apple HIG / Material both >= 44-48pt). */
export const MIN_TOUCH_TARGET = 48;
