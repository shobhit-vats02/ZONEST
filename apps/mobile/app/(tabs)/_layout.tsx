import { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import {
  Compass,
  Home,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ZText } from '@/components/ui/ZText';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_META: Record<string, { label: string; icon: LucideIcon }> = {
  index: { label: 'Home', icon: Home },
  discover: { label: 'Discover', icon: Compass },
  roommates: { label: 'Roommates', icon: Users },
  groups: { label: 'Groups', icon: UsersRound },
  profile: { label: 'Profile', icon: UserRound },
};

interface TabItemProps {
  label: string;
  icon: LucideIcon;
  focused: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}

function TabItem({ label, icon: Icon, focused, onPress, accessibilityLabel }: TabItemProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(focused ? 1 : 0.94);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  useEffect(() => {
    if (reduceMotion) {
      // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are mutable by design.
      scale.value = focused ? 1 : 0.94;
      return;
    }
    scale.value = withSpring(focused ? 1 : 0.94, { damping: 18, stiffness: 320 });
  }, [focused, reduceMotion, scale]);

  const tint = focused ? colors.primary : colors.textMuted;

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      style={{ flex: 1 }}
    >
      <Animated.View
        style={[
          animatedStyle,
          {
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            minHeight: 52,
            borderRadius: radius.xl,
            paddingVertical: spacing.sm,
            backgroundColor: focused ? `${colors.primary}24` : 'transparent',
          },
        ]}
      >
        <Icon size={23} color={tint} strokeWidth={focused ? 2.4 : 2} />
        <ZText
          variant="caption"
          color={tint}
          style={{ fontSize: 11, lineHeight: 13 }}
          numberOfLines={1}
        >
          {label}
        </ZText>
      </Animated.View>
    </Pressable>
  );
}

function CustomTabBar(props: TabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { state, descriptors, emitter, navigateToTab } = props;

  return (
    <View
      accessibilityRole="tablist"
      style={{
        position: 'absolute',
        left: spacing.md,
        right: spacing.md,
        bottom: insets.bottom + spacing.sm,
        flexDirection: 'row',
        backgroundColor: `${colors.surfaceElevated}D9`,
        borderWidth: 1,
        borderColor: `${colors.primary}55`,
        borderRadius: 32,
        padding: spacing.xs,
        overflow: 'hidden',
        shadowColor: colors.primary,
        shadowOpacity: 0.14,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 8 },
        elevation: 10,
      }}
    >
      <BlurView
        intensity={54}
        tint={colors.statusBar === 'light' ? 'dark' : 'light'}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
      {state.routes.map((route, index) => {
        const meta = TAB_META[route.name] ?? { label: route.name, icon: Home };
        const focused = state.index === index;
        const options = descriptors[route.key]?.options;

        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };

        return (
          <TabItem
            key={route.key}
            label={meta.label}
            icon={meta.icon}
            focused={focused}
            onPress={onPress}
            accessibilityLabel={options?.title ?? meta.label}
          />
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="discover" options={{ title: 'Discover' }} />
      <Tabs.Screen name="roommates" options={{ title: 'Roommates' }} />
      <Tabs.Screen name="groups" options={{ title: 'Groups' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
