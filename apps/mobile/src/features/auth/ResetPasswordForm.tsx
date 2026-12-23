import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { resetPasswordSchema, type ResetPasswordFormValues } from '@/lib/validation';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import { useAuthStore } from './authStore';

/**
 * Reached from a password-recovery deep link (`zonest://reset-password`).
 * Supabase establishes a recovery session from the link tokens (handled
 * in app/(auth)/callback.tsx, which forwards type=recovery here); this
 * form then sets the new password via auth.updateUser.
 */
export function ResetPasswordForm() {
  const { colors } = useTheme();
  const updatePassword = useAuthStore((state) => state.updatePassword);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
    mode: 'onBlur',
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    const result = await updatePassword(values.password);
    if (result.error) {
      setSubmitError(result.error);
      return;
    }
    router.replace('/');
  });

  return (
    <View style={{ gap: spacing.lg }}>
      <ZText variant="bodyMedium" muted>
        Choose a new password for your ZONEST account.
      </ZText>
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <TextField
            label="New password"
            placeholder="At least 8 characters, a letter and a number"
            secureTextEntry
            textContentType="newPassword"
            autoComplete="new-password"
            leadingIcon={<Lock size={20} color={colors.textMuted} />}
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
            label="Confirm new password"
            secureTextEntry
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
        title="Set new password"
        onPress={onSubmit}
        loading={isSubmitting}
        accessibilityLabel="Set new password"
      />
    </View>
  );
}
