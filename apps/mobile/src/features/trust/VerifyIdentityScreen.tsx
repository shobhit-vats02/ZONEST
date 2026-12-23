import { Image as ExpoImage } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Camera, Clock3, Lock, ServerOff, ShieldCheck, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, Chip } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { useProfileQuery } from '@/features/profile/useProfileQueries';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import { VERIFICATION_DOC_KINDS, verificationDocKindLabel } from './trustConstants';
import type { VerificationDocKind } from './trustTypes';
import { useTrustActions } from './useTrustActions';
import { useMyVerification } from './useTrustQueries';

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime())
    ? ''
    : parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * ID verification (Phase 5). The document goes to a PRIVATE bucket;
 * only trust & safety reviewers can view it (short-lived signed
 * URLs) to approve the "ID verified" badge. It is never displayed on
 * the public profile. Approval flips `profiles.id_verified` in the
 * database.
 */
export function VerifyIdentityScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const profileQuery = useProfileQuery(userId);
  const verificationQuery = useMyVerification(userId);
  const actions = useTrustActions(userId);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

  const [docKind, setDocKind] = useState<VerificationDocKind>('aadhaar');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const verified = profileQuery.data?.id_verified === true;
  const latest = verificationQuery.data ?? null;
  const pending = latest?.status === 'pending';
  const rejected = latest?.status === 'rejected';

  const pickImage = async () => {
    setFormError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setFormError('Photo access is needed to upload your ID. You can allow it in system settings.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (asset) setImageUri(asset.uri);
  };

  const submit = () => {
    if (!imageUri) {
      setFormError('Choose a clear photo of your ID first.');
      return;
    }
    setFormError(null);
    actions.submitVerification(docKind, imageUri);
    setImageUri(null);
  };

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <ScreenHeader title="Verify your ID" onBack={back} />
        <EmptyState
          icon={<ServerOff size={28} color={colors.primary} />}
          title="Backend not configured"
          message="ID verification needs the ZONEST backend. Add your Supabase project keys to .env (see docs/SETUP_SUPABASE.md), then restart the app."
        />
      </Screen>
    );
  }

  if (!userId) {
    return (
      <Screen>
        <ScreenHeader title="Verify your ID" onBack={back} />
        <EmptyState
          icon={<ShieldCheck size={28} color={colors.primary} />}
          title="Sign in to verify"
          message="Verification links your ID to this account so members know you’re a real person."
          action={<Button title="Go to sign in" onPress={() => router.replace('/(auth)/login')} />}
        />
      </Screen>
    );
  }

  const loading = profileQuery.isPending || verificationQuery.isPending;

  return (
    <Screen>
      <ScreenHeader title="Verify your ID" onBack={back} />
      <View style={{ gap: spacing.md, paddingBottom: spacing.xl }}>
        <ZText variant="bodyMedium" muted>
          Verified members earn an “ID verified” badge on their roommate profile and in groups,
          so people can house-hunt with confidence.
        </ZText>

        {actions.error ? (
          <Card>
            <View style={{ gap: spacing.sm }}>
              <ZText variant="bodyMedium" color={colors.error}>
                {actions.error}
              </ZText>
              <Button title="Dismiss" variant="ghost" onPress={actions.clearError} />
            </View>
          </Card>
        ) : null}

        {loading ? (
          <Skeleton height={180} />
        ) : verified ? (
          <Card>
            <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md }}>
              <ShieldCheck size={48} color={colors.success} />
              <ZText variant="subheading">ID verified</ZText>
              <ZText variant="bodyMedium" muted align="center">
                Your badge appears on your roommate profile and in your groups. You don’t need to
                verify again.
              </ZText>
            </View>
          </Card>
        ) : pending && latest ? (
          <Card>
            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Clock3 size={20} color={colors.warning} />
                <ZText variant="subheading">In review</ZText>
              </View>
              <ZText variant="bodyMedium" muted>
                Your {verificationDocKindLabel(latest.docKind).toLowerCase()} submitted on{' '}
                {formatDate(latest.createdAt)} is being reviewed — usually within a couple of
                days. We’ll notify you here when it’s decided.
              </ZText>
            </View>
          </Card>
        ) : (
          <>
            {rejected && latest ? (
              <Card>
                <View style={{ gap: spacing.sm }}>
                  <ZText variant="subheading" color={colors.error}>
                    Last submission wasn’t accepted
                  </ZText>
                  <ZText variant="bodyMedium" muted>
                    {latest.reviewNote
                      ? latest.reviewNote
                      : 'The photo may have been unclear or cropped. Please retake it in good light, fully visible.'}
                  </ZText>
                  <ZText variant="caption" muted>
                    Submitted {formatDate(latest.createdAt)} · {verificationDocKindLabel(latest.docKind)}
                  </ZText>
                </View>
              </Card>
            ) : null}

            <Card>
              <View style={{ gap: spacing.md }}>
                <ZText variant="label">Document type</ZText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {VERIFICATION_DOC_KINDS.map((option) => (
                    <Chip
                      key={option.key}
                      label={option.label}
                      selected={docKind === option.key}
                      onPress={() => setDocKind(option.key)}
                    />
                  ))}
                </View>

                {imageUri ? (
                  <View style={{ gap: spacing.sm }}>
                    <ExpoImage
                      source={{ uri: imageUri }}
                      style={{ width: '100%', height: 180, borderRadius: radius.md }}
                      contentFit="cover"
                      accessibilityLabel="Selected ID document preview"
                    />
                    <Button
                      title="Choose a different photo"
                      variant="secondary"
                      leadingIcon={<Camera size={16} color={colors.primary} />}
                      onPress={() => void pickImage()}
                      accessibilityLabel="Choose a different ID photo"
                    />
                  </View>
                ) : (
                  <Button
                    title="Add a photo of your ID"
                    variant="secondary"
                    leadingIcon={<Camera size={16} color={colors.primary} />}
                    onPress={() => void pickImage()}
                    accessibilityLabel="Add a photo of your ID"
                  />
                )}

                <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
                  <Lock size={16} color={colors.textMuted} style={{ marginTop: 2 }} />
                  <ZText variant="caption" muted style={{ flex: 1 }}>
                    Stored privately — only ZONEST trust & safety reviewers can view it (via
                    expiring links) to approve your badge. It never appears on your public
                    profile.
                  </ZText>
                </View>

                {formError ? (
                  <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
                    {formError}
                  </ZText>
                ) : null}

                <Button
                  title={actions.isBusy('verification-submit') ? 'Submitting…' : 'Submit for review'}
                  onPress={submit}
                  loading={actions.isBusy('verification-submit')}
                  disabled={actions.isBusy('verification-submit')}
                  accessibilityLabel="Submit ID for verification"
                />
                {imageUri ? (
                  <Button
                    title="Remove photo"
                    variant="ghost"
                    leadingIcon={<Trash2 size={14} color={colors.error} />}
                    onPress={() => setImageUri(null)}
                    accessibilityLabel="Remove selected ID photo"
                  />
                ) : null}
              </View>
            </Card>
          </>
        )}
      </View>
    </Screen>
  );
}
