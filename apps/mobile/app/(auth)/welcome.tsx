import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Building2, MapPin, Users } from 'lucide-react-native';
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
import { gradientStops, radius, spacing } from '@/theme/tokens';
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
    <Screen scrollable>
      <View style={{ paddingTop: spacing.sm }}>
        <Logo markSize={36} />
      </View>

      <View style={{ height: 252, marginTop: spacing.md }}>
        <LinearGradient
          colors={[gradientStops.hero[0], gradientStops.hero[1], gradientStops.hero[2]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: '82%',
            height: 210,
            borderRadius: radius.xl,
            padding: spacing.lg,
            justifyContent: 'flex-end',
          }}
        >
          <Building2 size={36} color="#FFFFFF" />
          <ZText variant="subheading" color="#FFFFFF" style={{ marginTop: spacing.sm }}>
            Homes, listed by owners
          </ZText>
          <ZText variant="caption" color="#FFFFFFCC">
            No brokers. No hidden charges.
          </ZText>
        </LinearGradient>

        <FloatingCard
          delay={120}
          style={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            width: '62%',
            backgroundColor: colors.surfaceElevated,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.lg,
            padding: spacing.md,
            gap: spacing.sm,
            shadowColor: colors.shadow,
            shadowOpacity: 0.18,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 8 },
            elevation: 6,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Users size={18} color={colors.primary} />
            <ZText variant="label">Roommate compatibility</ZText>
          </View>
          <AlignmentBar label="Sleep & budget" widthPercent={86} />
          <AlignmentBar label="Cleanliness" widthPercent={72} />
        </FloatingCard>

        <FloatingCard
          delay={240}
          style={{
            position: 'absolute',
            right: spacing.sm,
            bottom: 8,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            backgroundColor: colors.surfaceElevated,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.pill,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          }}
        >
          <MapPin size={16} color={colors.secondary} />
          <ZText variant="caption">Vadodara · near Parul University</ZText>
        </FloatingCard>
      </View>

      <View style={{ gap: spacing.md }}>
        <ZText variant="displayLarge">
          Find your home.{'\n'}
          <ZText variant="displayLarge" color={colors.primary}>
            Find your people.
          </ZText>
        </ZText>
        <ZText variant="body" muted>
          Discover spaces that fit your life and people who fit your
          lifestyle. Find rentals directly from owners, discover compatible
          roommates and make your next move with confidence.
        </ZText>
      </View>

      <View style={{ gap: spacing.sm }}>
        <Button
          title="Get started"
          onPress={() => router.push('/register')}
          accessibilityLabel="Get started"
        />
        <Button
          title="I already have an account"
          variant="secondary"
          onPress={() => router.push('/login')}
          accessibilityLabel="I already have an account"
        />
      </View>

      <ZText variant="caption" faint align="center">
        {`${APP_TAGLINE} Broker-free rentals, compatibility-first roommates.`}
      </ZText>
    </Screen>
  );
}
