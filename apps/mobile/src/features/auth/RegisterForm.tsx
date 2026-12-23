import { zodResolver } from '@hookform/resolvers/zod';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { CheckCircle2, Eye, EyeOff, Lock, Mail, User } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { useOnboardingStore } from '@/features/onboarding/onboardingStore';
import { registerSchema, type RegisterFormValues } from '@/lib/validation';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import { useAuthStore } from './authStore';

function PasswordVisibilityToggle({
  visible,
  onToggle,
}: {
  visible: boolean;
  onToggle: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={visible ? 'Hide password' : 'Show password'}
      accessibilityRole="button"
      hitSlop={12}
      onPress={onToggle}
      style={{ padding: spacing.xs }}
    >
      {visible ? (
        <EyeOff size={20} color={colors.textMuted} />
      ) : (
        <Eye size={20} color={colors.textMuted} />
      )}
    </Pressable>
  );
}

export function RegisterForm() {
  const { colors } = useTheme();
  const signUp = useAuthStore((state) => state.signUp);
  const isConfigured = useAuthStore((state) => state.isConfigured);
  const clearDraft = useOnboardingStore((state) => state.clearDraft);
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
    mode: 'onBlur',
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    const result = await signUp({
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      password: values.password,
    });
    if (result.error) {
      setSubmitError(result.error);
      return;
    }
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
    if (result.needsEmailConfirmation) {
      // No session exists yet — do NOT pretend the user is signed in.
      setNeedsConfirmation(true);
      return;
    }
    clearDraft();
    router.replace('/');
  });

  if (needsConfirmation) {
    return (
      <Card>
        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <CheckCircle2 size={40} color={colors.success} />
          <ZText variant="heading" align="center">
            Check your inbox
          </ZText>
          <ZText variant="bodyMedium" muted align="center">
            We sent a confirmation link to your email. Open it to activate
            your account, then sign in — your onboarding will pick up right
            where you left off.
          </ZText>
          <Button
            title="Go to sign in"
            onPress={() => router.replace('/login')}
            style={{ alignSelf: 'stretch' }}
          />
        </View>
      </Card>
    );
  }

  return (
    <View style={{ gap: spacing.lg }}>
      <Controller
        control={control}
        name="fullName"
        render={({ field }) => (
          <TextField
            label="Full name"
            placeholder="Your name"
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            leadingIcon={<User size={20} color={colors.textMuted} />}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.fullName?.message}
            returnKeyType="next"
          />
        )}
      />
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
            placeholder="At least 8 characters, a letter and a number"
            secureTextEntry={!showPassword}
            textContentType="newPassword"
            autoComplete="new-password"
            leadingIcon={<Lock size={20} color={colors.textMuted} />}
            trailing={
              <PasswordVisibilityToggle
                visible={showPassword}
                onToggle={() => setShowPassword((value) => !value)}
              />
            }
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
            returnKeyType="next"
          />
        )}
      />
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field }) => (
          <TextField
            label="Confirm password"
            placeholder="Repeat your password"
            secureTextEntry={!showPassword}
            textContentType="newPassword"
            autoComplete="new-password"
            leadingIcon={<Lock size={20} color={colors.textMuted} />}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.confirmPassword?.message}
            returnKeyType="done"
            onSubmitEditing={() => { void onSubmit(); }}
          />
        )}
      />

      {submitError ? (
        <ZText variant="bodyMedium" color={colors.error} accessibilityLiveRegion="polite">
          {submitError}
        </ZText>
      ) : null}

      <Button
        title="Create account"
        onPress={onSubmit}
        loading={isSubmitting}
        disabled={!isConfigured}
        accessibilityLabel="Create account"
      />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.xs }}>
        <ZText variant="bodyMedium" muted>
          Already have an account?
        </ZText>
        <Pressable
          accessibilityLabel="Sign in"
          accessibilityRole="link"
          hitSlop={8}
          onPress={() => router.push('/login')}
        >
          <ZText variant="label" color={colors.primary}>
            Sign in
          </ZText>
        </Pressable>
      </View>
    </View>
  );
}
