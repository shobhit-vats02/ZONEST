import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ImagePlus, MapPin, Phone, User } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { useAuthStore } from '@/features/auth/authStore';
import { editProfileSchema, type EditProfileFormValues } from '@/lib/validation';
import { updateProfile, uploadAvatar } from '@/services/profileService';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import type { Profile } from '@/types/database';

import { isLocalFileUri, pickAvatarImage } from './avatarPicker';

export function EditProfileForm({ initial }: { initial: Profile }) {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  const [localAvatarUri, setLocalAvatarUri] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<EditProfileFormValues>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      fullName: initial.full_name ?? '',
      phone: initial.phone ?? '',
      city: initial.city ?? '',
      intro: initial.intro ?? '',
    },
    mode: 'onBlur',
  });

  const avatarChanged = Boolean(localAvatarUri && isLocalFileUri(localAvatarUri));
  const previewUri = localAvatarUri ?? initial.avatar_url;

  const handlePickPhoto = async () => {
    setAvatarError(null);
    const result = await pickAvatarImage();
    if (result.error) setAvatarError(result.error);
    if (result.uri) {
      setLocalAvatarUri(result.uri);
      setSaved(false);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    if (!user) {
      setSaveError('You need to be signed in to save changes.');
      return;
    }
    setSaveError(null);
    setSaved(false);
    setIsSaving(true);

    let avatarUrl = initial.avatar_url;
    if (avatarChanged && localAvatarUri) {
      try {
        avatarUrl = await uploadAvatar(user.id, localAvatarUri);
      } catch {
        setIsSaving(false);
        setAvatarError(
          'The photo could not be uploaded. Your other changes were not saved either — please retry.',
        );
        return;
      }
    }

    try {
      await updateProfile(user.id, {
        full_name: values.fullName.trim(),
        phone: values.phone.trim() || null,
        city: values.city.trim(),
        intro: values.intro.trim() || null,
        avatar_url: avatarUrl,
      });
    } catch {
      setIsSaving(false);
      setSaveError('Could not save your changes. Check your connection and try again.');
      return;
    }

    await queryClient.invalidateQueries({ queryKey: ['profile', user.id] });
    setIsSaving(false);
    setSaved(true);
  });

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ alignItems: 'center', gap: spacing.sm }}>
        <Avatar uri={previewUri} name={initial.full_name ?? user?.email} size={88} />
        <Pressable
          accessibilityLabel="Change profile photo"
          accessibilityRole="button"
          hitSlop={8}
          onPress={handlePickPhoto}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
        >
          <ImagePlus size={18} color={colors.primary} />
          <ZText variant="label" color={colors.primary}>
            {previewUri ? 'Change photo' : 'Add a photo'}
          </ZText>
        </Pressable>
        {avatarError ? (
          <ZText variant="caption" color={colors.warning} align="center">
            {avatarError}
          </ZText>
        ) : null}
        {avatarChanged ? (
          <ZText variant="caption" faint>
            New photo uploads when you save.
          </ZText>
        ) : null}
      </View>

      <Controller
        control={control}
        name="fullName"
        render={({ field }) => (
          <TextField
            label="Full name"
            placeholder="Your name"
            autoCapitalize="words"
            leadingIcon={<User size={20} color={colors.textMuted} />}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.fullName?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <TextField
            label="Phone number (optional)"
            placeholder="+91 ..."
            keyboardType="phone-pad"
            leadingIcon={<Phone size={20} color={colors.textMuted} />}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.phone?.message}
            hint="Never shown in discovery."
          />
        )}
      />
      <Controller
        control={control}
        name="city"
        render={({ field }) => (
          <TextField
            label="City"
            placeholder="e.g. Vadodara"
            autoCapitalize="words"
            leadingIcon={<MapPin size={20} color={colors.textMuted} />}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.city?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="intro"
        render={({ field }) => (
          <TextField
            label="Short introduction (optional)"
            placeholder="A line or two about you"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.intro?.message}
            multiline
            maxLength={280}
          />
        )}
      />

      {saveError ? (
        <ZText variant="bodyMedium" color={colors.error} accessibilityLiveRegion="polite">
          {saveError}
        </ZText>
      ) : null}
      {saved ? (
        <Card>
          <ZText variant="bodyMedium" color={colors.success} align="center">
            Profile saved.
          </ZText>
        </Card>
      ) : null}

      <Button
        title="Save changes"
        onPress={onSubmit}
        loading={isSaving}
        disabled={!isDirty && !avatarChanged}
        accessibilityLabel="Save changes"
      />
      <Button
        title="Done"
        variant="ghost"
        onPress={() => router.back()}
        accessibilityLabel="Done editing profile"
      />
    </View>
  );
}
