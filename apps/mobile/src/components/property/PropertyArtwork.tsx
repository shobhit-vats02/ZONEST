import { LinearGradient } from 'expo-linear-gradient';
import { Building2, Sparkles } from 'lucide-react-native';
import { View } from 'react-native';

import { ZText } from '@/components/ui/ZText';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export function PropertyArtwork({ label }: { label: string }) {
  const { colors } = useTheme();

  return (
    <LinearGradient
      colors={['#182522', '#10171B', '#07090D']}
      start={{ x: 0.06, y: 0 }}
      end={{ x: 0.95, y: 1 }}
      style={{ flex: 1, overflow: 'hidden', justifyContent: 'space-between', padding: spacing.md }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 230,
          height: 230,
          borderRadius: radius.pill,
          right: -74,
          top: -110,
          backgroundColor: `${colors.primary}1B`,
          shadowColor: colors.primary,
          shadowOpacity: 0.32,
          shadowRadius: 64,
          elevation: 18,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: -60,
          bottom: -132,
          width: 280,
          height: 220,
          borderRadius: 140,
          backgroundColor: '#64D5C30C',
        }}
      />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View
          style={{
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: '#FFFFFF28',
            paddingHorizontal: spacing.sm,
            paddingVertical: 5,
            backgroundColor: '#080B0EA6',
          }}
        >
          <ZText variant="caption" color={colors.primary} style={{ fontSize: 10, letterSpacing: 1.1 }}>
            ZONEST · SPACES
          </ZText>
        </View>
        <Sparkles size={16} color={`${colors.primary}CC`} />
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View
          style={{
            position: 'absolute',
            width: 176,
            height: 122,
            borderRadius: radius.xl,
            borderWidth: 1,
            borderColor: '#FFFFFF20',
            backgroundColor: '#FFFFFF08',
            transform: [{ rotate: '-9deg' }, { translateX: -16 }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: 160,
            height: 110,
            borderRadius: radius.xl,
            borderWidth: 1,
            borderColor: `${colors.primary}35`,
            backgroundColor: `${colors.primary}0A`,
            transform: [{ rotate: '7deg' }, { translateX: 16 }],
          }}
        />
        <Building2 size={58} color={colors.primary} strokeWidth={1.15} />
        <View
          style={{
            marginTop: spacing.sm,
            width: 90,
            height: 1,
            backgroundColor: `${colors.primary}8A`,
          }}
        />
      </View>

      <View style={{ alignItems: 'center', gap: 3 }}>
        <ZText variant="label" color="#FFFFFF" style={{ letterSpacing: 1.3 }}>
          {label}
        </ZText>
        <ZText variant="caption" color="#FFFFFF9C" style={{ fontSize: 10 }}>
          Listing details remain available below
        </ZText>
      </View>
    </LinearGradient>
  );
}
