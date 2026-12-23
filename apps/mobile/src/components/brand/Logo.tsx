import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeContext';
import { fontFamily, gradientStops, spacing } from '@/theme/tokens';

import { ZText } from '../ui/ZText';

/**
 * ZONEST mark: a location pin fused with a home outline and a central
 * connection node — place, home and people in one gesture. Original
 * artwork; the same geometry is rendered into the PNG app icon/splash
 * assets (see docs/brand or the asset generation notes in README).
 */
export function LogoMark({ size = 40 }: { size?: number }) {
  const [from, via, to] = gradientStops.brand;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="ZONEST logo">
      <Defs>
        <LinearGradient id="zonest-brand-gradient" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="0.55" stopColor={via} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Path
        d="M32 3C21 3 12 12.5 12 24c0 14 20 37 20 37s20-23 20-37C52 12.5 43 3 32 3Z"
        fill="url(#zonest-brand-gradient)"
      />
      <Path
        d="M21 30.5 32 20.5l11 10M25 28v11.5M39 28v11.5M25 39.5h14"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={3.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={32} cy={35} r={2.1} fill="#FFFFFF" />
    </Svg>
  );
}

interface LogoProps {
  markSize?: number;
  showTagline?: boolean;
  align?: 'left' | 'center';
}

/** Mark + ZONEST wordmark lockup for headers, welcome and splash-adjacent UI. */
export function Logo({ markSize = 40, showTagline = false, align = 'left' }: LogoProps) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        alignSelf: align === 'center' ? 'center' : undefined,
      }}
    >
      <LogoMark size={markSize} />
      <View style={{ gap: 1 }}>
        <ZText
          style={{
            fontFamily: fontFamily.display,
            fontSize: markSize * 0.52,
            lineHeight: markSize * 0.58,
            letterSpacing: 2,
            color: colors.text,
          }}
        >
          ZONEST
        </ZText>
        {showTagline ? (
          <ZText variant="caption" muted>
            Find your home. Find your people.
          </ZText>
        ) : null}
      </View>
    </View>
  );
}
