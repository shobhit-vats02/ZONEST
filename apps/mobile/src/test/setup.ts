/// <reference types="jest" />
/* eslint-disable @typescript-eslint/no-require-imports -- Jest mock factories intentionally require modules inside the factory (hoisting) */
/**
 * Jest environment mocks for native modules. These replace DEVICE
 * implementations (keychain, haptics, animations) with deterministic
 * in-memory behaviour — they never stand in for backend behaviour:
 * no test in this suite pretends a Supabase call succeeded.
 */

// --- Reanimated: minimal, deterministic ------------------------------------
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View, Text } = require('react-native');

  const MockView = React.forwardRef((props: Record<string, unknown>, ref: unknown) =>
    React.createElement(View, { ...(props as object), ref }, props.children),
  );
  MockView.displayName = 'MockAnimatedView';
  const MockText = React.forwardRef((props: Record<string, unknown>, ref: unknown) =>
    React.createElement(Text, { ...(props as object), ref }, props.children),
  );
  MockText.displayName = 'MockAnimatedText';

  const enteringBuilder: Record<string, unknown> = {};
  const chain = () => enteringBuilder;
  enteringBuilder.delay = chain;
  enteringBuilder.duration = chain;
  enteringBuilder.springify = chain;

  return {
    __esModule: true,
    default: { View: MockView, Text: MockText, createAnimatedComponent: (c: unknown) => c },
    View: MockView,
    Text: MockText,
    createAnimatedComponent: (c: unknown) => c,
    useSharedValue: (initial: number) => ({ value: initial }),
    useAnimatedStyle: (fn: () => Record<string, unknown>) => {
      try {
        return fn();
      } catch {
        return {};
      }
    },
    useReducedMotion: () => false,
    withSpring: (value: unknown) => value,
    withTiming: (value: unknown) => value,
    withRepeat: (value: unknown) => value,
    cancelAnimation: () => undefined,
    FadeInDown: enteringBuilder,
    FadeInRight: enteringBuilder,
    FadeIn: enteringBuilder,
  };
});

// --- Lucide icons --------------------------------------------------------------
// lucide-react-native ships ESM that Jest (CJS) cannot load, and fighting
// transformIgnorePatterns under pnpm's .pnpm layout breaks the preset
// setup. Icons are decorative — names/labels come from parents — so a
// stand-in component is the honest, sufficient test double here.
jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockIcon = (props: Record<string, unknown>) =>
    React.createElement(View, {
      style: {
        width: (props.size as number | undefined) ?? 20,
        height: (props.size as number | undefined) ?? 20,
      },
    });
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true;
        return MockIcon;
      },
    },
  );
});

// --- SecureStore: in-memory map so chunking logic is really exercised ------
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
  };
});

// --- AsyncStorage --------------------------------------------------------------
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// --- Haptics -------------------------------------------------------------------
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(async () => undefined),
  selectionAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

// --- Expo Image ------------------------------------------------------------------
jest.mock('expo-image', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Image = (props: Record<string, unknown>) =>
    React.createElement(View, { testID: props.accessibilityLabel as string | undefined });
  return { Image };
});
