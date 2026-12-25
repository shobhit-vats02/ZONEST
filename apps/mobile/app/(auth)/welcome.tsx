import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Building2, MapPin, ShieldCheck, Users } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  FadeInDown,
} from 'react-native-reanimated';

import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { APP_TAGLINE } from '@/constants/config';
import { DEMO_MODE_ENABLED } from '@/demo/demoConfig';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

function FloatingCard({
  style,
  children,
  delay = 0,
}: {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  delay?: number;
}) {
  const reduceMotion = useReducedMotion();
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    translateY.value = withRepeat(withTiming(-6, { duration: 2400 }), -1, true);
    return () => {
      translateY.value = withTiming(0, { duration: 200 });
    };
  }, [reduceMotion, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.delay(delay).duration(420)}
      style={[animatedStyle, style]}
    >
      {children}
    </Animated.View>
  );
}

function AlignmentBar({ label, widthPercent }: { label: string; widthPercent: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <ZText variant="caption" muted>
        {label}
      </ZText>
      <View
        style={{
          height: 6,
          borderRadius: radius.pill,
          backgroundColor: colors.surfacePressed,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            width: `${widthPercent}%`,
            height: '100%',
            borderRadius: radius.pill,
            backgroundColor: colors.secondary,
          }}
        />
      </View>
    </View>
  );
}

export default function WelcomeScreen() {
  const { colors } = useTheme();

  return (
    <Screen scrollable contentStyle={{ paddingTop: spacing.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Logo markSize={36} />
        <View
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 6,
            borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill,
            paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
            backgroundColor: colors.surface,
          }}
        >
          <ShieldCheck size={14} color={colors.primary} />
          <ZText variant="caption">Trusted by owners</ZText>
        </View>
      </View>

      <View style={{ height: 270, marginTop: spacing.sm }}>
        <LinearGradient
          colors={['#171B22', '#101318', '#080A0D']}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            position: 'absolute', top: 0, right: 0, width: '78%', height: 224,
            borderRadius: 32, padding: spacing.lg, justifyContent: 'flex-end',
            borderWidth: 1, borderColor: colors.border,
          }}
        >
          <View
            style={{ position: 'absolute', right: 16, top: 18, width: 74, height: 74,
              borderRadius: 37, backgroundColor: `${colors.primary}1F`, alignItems: 'center', justifyContent: 'center' }}
          >
            <Building2 size={34} color={colors.primary} />
          </View>
          <ZText variant="subheading" style={{ maxWidth: 180 }}>Homes, listed by owners</ZText>
          <ZText variant="caption" muted>No brokers. No hidden charges.</ZText>
        </LinearGradient>

        <FloatingCard delay={120} style={{
          position: 'absolute', left: 0, bottom: 0, width: '64%',
          backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border,
          borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm,
          shadowColor: '#000000', shadowOpacity: 0.32, shadowRadius: 22,
          shadowOffset: { width: 0, height: 10 }, elevation: 8,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Users size={18} color={colors.primary} />
            <ZText variant="label">Roommate match</ZText>
          </View>
          <AlignmentBar label="Sleep & budget" widthPercent={86} />
          <AlignmentBar label="Cleanliness" widthPercent={72} />
        </FloatingCard>

        <FloatingCard delay={240} style={{
          position: 'absolute', right: 8, bottom: 14, flexDirection: 'row',
          alignItems: 'center', gap: spacing.xs, backgroundColor: colors.primary,
          borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
        }}>
          <MapPin size={15} color={colors.onPrimary} />
          <ZText variant="caption" color={colors.onPrimary}>Vadodara</ZText>
        </FloatingCard>
      </View>

      <View style={{ gap: spacing.sm }}>
        <ZText variant="displayLarge">
          Find your home.{'\n'}
          <ZText variant="displayLarge" color={colors.primary}>Find your people.</ZText>
        </ZText>
        <ZText variant="body" muted>
          Discover spaces that fit your life and people who fit your lifestyle.
          Rentals, roommates and trusted connections in one place.
        </ZText>
      </View>

      <View style={{ gap: spacing.sm }}>
        <Button title="Get started" onPress={() => router.push('/register')} />
        <Button title="I already have an account" variant="secondary" onPress={() => router.push('/login')} />
        {DEMO_MODE_ENABLED ? (
          <Button title="Explore sample homes" variant="ghost" onPress={() => router.push('/discover')} />
        ) : null}
      </View>

      <ZText variant="caption" faint align="center">
        {APP_TAGLINE}
      </ZText>
    </Screen>
  );
}
