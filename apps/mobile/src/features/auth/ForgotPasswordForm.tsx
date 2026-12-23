import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Mail, MailCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '@/lib/validation';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import { useAuthStore } from './authStore';

export function ForgotPasswordForm() {
  const { colors } = useTheme();
  const sendPasswordReset = useAuthStore((state) => state.sendPasswordReset);
  const isConfigured = useAuthStore((state) => state.isConfigured);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
    mode: 'onBlur',
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    const result = await sendPasswordReset(values.email.trim());
    if (result.error) {
      setSubmitError(result.error);
      return;
    }
    setSent(true);
  });

  if (sent) {
    return (
      <Card>
        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <MailCheck size={40} color={colors.success} />
          <ZText variant="heading" align="center">
            Reset link sent
          </ZText>
          <ZText variant="bodyMedium" muted align="center">
            If an account exists for that email, a password-reset link is on
            its way. Open it on this device to choose a new password.
          </ZText>
          <Button
            title="Back to sign in"
            onPress={() => router.replace('/login')}
            style={{ alignSelf: 'stretch' }}
          />
        </View>
      </Card>
    );
  }

  return (
    <View style={{ gap: spacing.lg }}>
      <ZText variant="bodyMedium" muted>
        Enter the email you registered with and we will send you a secure
        reset link.
      </ZText>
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
        title="Send reset link"
        onPress={onSubmit}
        loading={isSubmitting}
        disabled={!isConfigured}
        accessibilityLabel="Send reset link"
      />
    </View>
  );
}
