import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import {
  ArrowUpRight,
  BedDouble,
  Building2,
  MapPin,
  Sparkles,
  UsersRound,
} from 'lucide-react-native';
import { useWindowDimensions, View, Pressable } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { DEMO_MODE_ENABLED, DEMO_PROPERTIES } from '@/demo/demoData';
import { APP_TAGLINE } from '@/constants/config';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

const BROWSE_LINKS = [
  {
    title: 'Find your place',
    description: 'Apartments, rooms and student-friendly stays.',
    icon: Building2,
    route: '/discover',
  },
  {
    title: 'Meet your people',
    description: 'Find a roommate who fits your everyday life.',
    icon: UsersRound,
    route: '/roommates',
  },
  {
    title: 'Make a home together',
    description: 'Plan a shared search with a housing group.',
    icon: BedDouble,
    route: '/groups',
  },
] as const;

export default function WelcomeScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const isCompact = width < 400;
  const isWide = width >= 900;
  const sampleProperty = DEMO_MODE_ENABLED ? DEMO_PROPERTIES[0] : undefined;

  const openSampleHome = () => {
    router.push((sampleProperty ? `/property/${sampleProperty.id}` : '/discover') as Href);
  };

  return (
    <Screen
      scrollable
      contentStyle={{
        paddingTop: spacing.sm,
        paddingBottom: spacing.xxl,
        gap: spacing.xl,
      }}
    >
      <View
        style={{
          width: '100%',
          maxWidth: 1180,
          alignSelf: 'center',
          gap: spacing.xl,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: spacing.md,
          }}
        >
          <Logo markSize={isCompact ? 36 : 42} showTagline={!isCompact} />
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xs,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.pill,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              backgroundColor: colors.surface,
            }}
          >
            <MapPin size={14} color={colors.primary} />
            <ZText variant="caption" numberOfLines={1}>
              {isCompact ? 'Vadodara' : 'Vadodara, Gujarat'}
            </ZText>
          </View>
        </View>

        <View
          style={{
            flexDirection: isWide ? 'row' : 'column',
            alignItems: 'center',
            gap: isWide ? spacing.xxl : spacing.lg,
          }}
        >
          <Animated.View
            entering={reduceMotion ? undefined : FadeInDown.duration(480)}
            style={{
              flex: 1,
              width: isWide ? undefined : '100%',
              gap: spacing.lg,
              paddingVertical: isWide ? spacing.xl : 0,
            }}
          >
            <View
              style={{
                alignSelf: 'flex-start',
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.xs,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                borderRadius: radius.pill,
                backgroundColor: `${colors.primary}14`,
                borderWidth: 1,
                borderColor: `${colors.primary}35`,
              }}
            >
              <Sparkles size={14} color={colors.primary} />
              <ZText variant="caption" color={colors.primary}>
                A better way to find home
              </ZText>
            </View>

            <View style={{ gap: spacing.md }}>
              <ZText
                variant="displayLarge"
                style={{
                  fontSize: isWide ? 58 : 42,
                  lineHeight: isWide ? 64 : 48,
                  letterSpacing: isWide ? -1.5 : -0.8,
                  maxWidth: 610,
                }}
              >
                Your next chapter starts with a{' '}
                <ZText
                  variant="displayLarge"
                  color={colors.primary}
                  style={{
                    fontSize: isWide ? 58 : 42,
                    lineHeight: isWide ? 64 : 48,
                    letterSpacing: isWide ? -1.5 : -0.8,
                  }}
                >
                  place to belong.
                </ZText>
              </ZText>
              <ZText
                variant="body"
                muted
                style={{ maxWidth: 540, fontSize: isWide ? 17 : 16, lineHeight: 26 }}
              >
                Find a home that fits your life, a roommate who gets your rhythm,
                and a better way to make the move together.
              </ZText>
            </View>

            <View
              style={{
                flexDirection: isWide ? 'row' : 'column',
                gap: spacing.sm,
                maxWidth: 500,
              }}
            >
              <Button
                title="Find my place"
                leadingIcon={<ArrowUpRight size={18} color={colors.onPrimary} />}
                onPress={() => router.push('/register')}
                style={{ flex: isWide ? 1 : undefined }}
              />
              <Button
                title="I have an account"
                variant="secondary"
                onPress={() => router.push('/login')}
                style={{ flex: isWide ? 1 : undefined }}
              />
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {[0, 1, 2].map((item) => (
                  <View
                    key={item}
                    style={{
                      width: 30,
                      height: 30,
                      marginLeft: item === 0 ? 0 : -8,
                      borderRadius: radius.pill,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor:
                        item === 1 ? colors.surfacePressed : item === 2 ? colors.accent : colors.primary,
                      borderWidth: 2,
                      borderColor: colors.background,
                    }}
                  >
                    {item === 0 ? (
                      <Building2 size={14} color={colors.onPrimary} />
                    ) : item === 1 ? (
                      <UsersRound size={14} color={colors.text} />
                    ) : (
                      <MapPin size={13} color={colors.onPrimary} />
                    )}
                  </View>
                ))}
              </View>
              <ZText variant="caption" muted>
                Homes, roommates and shared living
              </ZText>
            </View>
          </Animated.View>

          <Animated.View
            entering={reduceMotion ? undefined : FadeInDown.delay(100).duration(560)}
            style={{
              width: isWide ? '48%' : '100%',
              height: isWide ? 510 : 310,
              maxWidth: isWide ? 560 : undefined,
              borderRadius: 32,
              overflow: 'hidden',
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.borderStrong,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={sampleProperty ? 'View sample home in Vadodara' : 'Explore homes in Vadodara'}
              onPress={openSampleHome}
              style={{ flex: 1 }}
            >
              {sampleProperty?.cover_image_url ? (
                <ExpoImage
                  source={{ uri: sampleProperty.cover_image_url }}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                  transition={350}
                  accessibilityLabel="Illustrative sample rental home in Vadodara"
                />
              ) : (
                <LinearGradient
                  colors={[colors.surfaceElevated, colors.surface, colors.background]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Building2 size={76} color={colors.primary} />
                </LinearGradient>
              )}
              <LinearGradient
                colors={['#080A0D00', '#080A0D73', '#080A0DF2']}
                locations={[0, 0.42, 1]}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 230,
                  justifyContent: 'flex-end',
                  padding: spacing.lg,
                  gap: spacing.sm,
                }}
              >
                <View
                  style={{
                    alignSelf: 'flex-start',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.xs,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    borderRadius: radius.pill,
                    backgroundColor: `${colors.background}D9`,
                    borderWidth: 1,
                    borderColor: `${colors.text}22`,
                  }}
                >
                  <MapPin size={13} color={colors.primary} />
                  <ZText variant="caption" color="#F5F7F2">
                    Vadodara, India
                  </ZText>
                </View>
                <ZText
                  variant="heading"
                  color="#F5F7F2"
                  style={{ fontSize: isWide ? 28 : 23, lineHeight: isWide ? 34 : 29 }}
                >
                  {sampleProperty?.title ?? 'A space for what comes next'}
                </ZText>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  {sampleProperty ? (
                    <>
                      <ZText variant="bodyMedium" color="#F5F7F2">
                        ₹{sampleProperty.rent_monthly.toLocaleString('en-IN')} / month
                      </ZText>
                      <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary }} />
                      <ZText variant="caption" color="#CFD4D9">
                        {sampleProperty.locality}
                      </ZText>
                    </>
                  ) : (
                    <ZText variant="caption" color="#CFD4D9">
                      Explore homes in Vadodara
                    </ZText>
                  )}
                  <ArrowUpRight size={18} color={colors.primary} style={{ marginLeft: 'auto' }} />
                </View>
                {sampleProperty ? (
                  <ZText variant="caption" color="#CFD4D9">
                    Sample listing · illustrative details, not verified
                  </ZText>
                ) : null}
              </LinearGradient>
              {DEMO_MODE_ENABLED ? (
                <View
                  style={{
                    position: 'absolute',
                    top: spacing.md,
                    left: spacing.md,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                    borderRadius: radius.pill,
                    backgroundColor: colors.primary,
                  }}
                >
                  <ZText variant="caption" color={colors.onPrimary}>
                    SAMPLE HOME
                  </ZText>
                </View>
              ) : null}
            </Pressable>
          </Animated.View>
        </View>

        <View style={{ gap: spacing.md }}>
          <View
            style={{
              flexDirection: isWide ? 'row' : 'column',
              alignItems: isWide ? 'flex-end' : 'flex-start',
              justifyContent: 'space-between',
              gap: spacing.sm,
            }}
          >
            <View style={{ gap: spacing.xs }}>
              <ZText variant="caption" color={colors.primary}>
                MAKE YOUR MOVE
              </ZText>
              <ZText variant="heading">More than four walls.</ZText>
            </View>
            <ZText variant="bodyMedium" muted style={{ maxWidth: 440 }}>
              Start with what matters to you. Your next home is a good place to begin.
            </ZText>
          </View>

          <View
            style={{
              flexDirection: isWide ? 'row' : 'column',
              gap: spacing.md,
            }}
          >
            {BROWSE_LINKS.map((item, index) => {
              const Icon = item.icon;
              return (
                <Pressable
                  key={item.route}
                  accessibilityRole="button"
                  accessibilityLabel={item.title}
                  onPress={() => router.push(item.route as Href)}
                  style={({ pressed }) => ({
                    flex: 1,
                    minHeight: 118,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    padding: spacing.md,
                    borderRadius: radius.lg,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                    opacity: pressed ? 0.86 : 1,
                  })}
                >
                  <View
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: index === 1 ? `${colors.accent}26` : `${colors.primary}1B`,
                    }}
                  >
                    <Icon size={22} color={index === 1 ? colors.accent : colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: spacing.xs }}>
                    <ZText variant="bodyMedium">{item.title}</ZText>
                    <ZText variant="caption" muted>
                      {item.description}
                    </ZText>
                  </View>
                  <ArrowUpRight size={17} color={colors.textFaint} />
                </Pressable>
              );
            })}
          </View>
        </View>

        <View
          style={{
            paddingTop: spacing.md,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            alignItems: 'center',
          }}
        >
          <ZText variant="caption" faint align="center">
            {APP_TAGLINE}
          </ZText>
        </View>
      </View>
    </Screen>
  );
}
