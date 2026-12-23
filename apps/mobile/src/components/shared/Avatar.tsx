import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '@/theme/ThemeContext';
import { fontFamily, gradientStops, radius } from '@/theme/tokens';

import { ZText } from '../ui/ZText';

export function getInitials(name?: string | null): string {
  const trimmed = name?.trim();
  if (!trimmed) return 'Z';
  const parts = trimmed.split(/\s+/);
  const first = parts[0]?.charAt(0) ?? 'Z';
  const second = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? '') : '';
  return `${first}${second}`.toUpperCase();
}

interface AvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: number;
  accessibilityLabel?: string;
}

/** Profile photo when one exists; honest initials tile otherwise (no stock faces). */
export function Avatar({ uri, name, size = 56, accessibilityLabel }: AvatarProps) {
  const { colors } = useTheme();
  if (uri) {
    return (
      <ExpoImage
        accessibilityLabel={accessibilityLabel ?? name ?? 'Profile photo'}
        source={{ uri }}
        style={{
          width: size,
          height: size,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.surfaceElevated,
        }}
        contentFit="cover"
        transition={200}
      />
    );
  }
  return (
    <LinearGradient
      colors={[gradientStops.brand[0], gradientStops.brand[1], gradientStops.brand[2]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: size,
        height: size,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ZText
        accessibilityLabel={accessibilityLabel ?? name ?? 'Profile'}
        style={{
          fontFamily: fontFamily.display,
          fontSize: size * 0.34,
          lineHeight: size * 0.4,
          color: '#FFFFFF',
        }}
      >
        {getInitials(name)}
      </ZText>
    </LinearGradient>
  );
}
