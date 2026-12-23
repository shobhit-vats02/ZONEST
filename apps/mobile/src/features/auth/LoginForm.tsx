import { zodResolver } from '@hookform/resolvers/zod';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { useTheme } from '@/theme/ThemeContext';
import { loginSchema, type LoginFormValues } from '@/lib/validation';
import { spacing } from '@/theme/tokens';

import { useAuthStore } from './authStore';

export function LoginForm() {
  const { colors } = useTheme();
  const signIn = useAuthStore((state) => state.signIn);
  const isConfigured = useAuthStore((state) => state.isConfigured);
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onBlur',
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    const result = await signIn(values.email.trim(), values.password);
    if (result.error) {
      setSubmitError(result.error);
      return;
    }
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
    // The root gate (app/index) routes to onboarding or tabs based on the
    // loaded profile — no hard-coded destination here.
    router.replace('/');
  });

  return (
    <View style={{ gap: spacing.lg }}>
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label="Email"
            placeholder="you@example.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            leadingIcon={<Mail size={20} color={colors.textMuted} />}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
            returnKeyType="next"
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <TextField
            label="Password"
            placeholder="Your password"
            secureTextEntry={!showPassword}
            textContentType="password"
            autoComplete="current-password"
            leadingIcon={<Lock size={20} color={colors.textMuted} />}
            trailing={
              <Pressable
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                accessibilityRole="button"
                hitSlop={12}
                onPress={() => setShowPassword((value) => !value)}
                style={{ padding: spacing.xs }}
              >
                {showPassword ? (
                  <EyeOff size={20} color={colors.textMuted} />
                ) : (
                  <Eye size={20} color={colors.textMuted} />
                )}
              </Pressable>
            }
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
            returnKeyType="done"
            onSubmitEditing={() => { void onSubmit(); }}
          />
        )}
      />

      <Pressable
        accessibilityLabel="Forgot password"
        accessibilityRole="link"
        hitSlop={8}
        onPress={() => router.push('/forgot-password')}
        style={{ alignSelf: 'flex-end' }}
      >
        <ZText variant="label" color={colors.primary}>
          Forgot password?
        </ZText>
      </Pressable>

      {submitError ? (
        <ZText variant="bodyMedium" color={colors.error} accessibilityLiveRegion="polite">
          {submitError}
        </ZText>
      ) : null}

      <Button
        title="Sign in"
        onPress={onSubmit}
        loading={isSubmitting}
        disabled={!isConfigured}
        accessibilityLabel="Sign in"
      />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.xs }}>
        <ZText variant="bodyMedium" muted>
          New to ZONEST?
        </ZText>
        <Pressable
          accessibilityLabel="Create an account"
          accessibilityRole="link"
          hitSlop={8}
          onPress={() => router.push('/register')}
        >
          <ZText variant="label" color={colors.primary}>
            Create an account
          </ZText>
        </Pressable>
      </View>
    </View>
  );
}
