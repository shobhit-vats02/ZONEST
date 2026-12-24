import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import {
  BedDouble,
  Building2,
  CheckCircle2,
  ChevronRight,
  Home,
  ImagePlus,
  Layers,
  MapPin,
  Pencil,
  Phone,
  Sparkles,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, View } from 'react-native';
import Animated, { FadeInRight, useReducedMotion } from 'react-native-reanimated';

import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/Button';
import { Card, Chip, SelectorCard } from '@/components/ui/Card';
import { ProgressSteps } from '@/components/ui/Controls';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import {
  ACCOMMODATION_TYPES,
  INTENTIONS,
  MOVE_IN_PERIODS,
  accommodationTypeLabel,
  intentionLabel,
  moveInPeriodLabel,
  type AccommodationTypeKey,
  type IntentionKey,
  type MoveInPeriodKey,
} from '@/constants/onboarding';
import { useAuthStore } from '@/features/auth/authStore';
import {
  isLocalFileUri,
  pickAvatarImage,
} from '@/features/profile/avatarPicker';
import { firstNameOf } from '@/features/profile/profileCompletion';
import {
  onboardingStep1Schema,
  onboardingStep2Schema,
  onboardingStep3Schema,
  parseBudgetText,
  type OnboardingStep1Values,
  type OnboardingStep3Values,
} from '@/lib/validation';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import {
  completeOnboarding,
  fetchProfile,
  uploadAvatar,
} from '@/services/profileService';
import { trackEvent } from '@/services/analyticsService';

import { buildCompletionPayload, useOnboardingStore, type OnboardingDraft } from './onboardingStore';

const INTENTION_ICONS: Record<IntentionKey, LucideIcon> = {
  looking_for_rental: Building2,
  looking_for_roommate: Users,
  need_both: Layers,
  have_room_need_roommate: BedDouble,
  group_need_property: Home,
};

const STEP_TITLES = [
  'About you',
  'What brings you to ZONEST?',
  'Your home preferences',
  'Review your profile',
] as const;

function formatBudget(value: string): string {
  const parsed = parseBudgetText(value);
  return parsed != null ? `₹${parsed.toLocaleString('en-IN')}` : 'Not set';
}

function SummaryRow({
  label,
  value,
  onEdit,
}: {
  label: string;
  value: string;
  onEdit?: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.sm,
      }}
    >
      <View style={{ flex: 1 }}>
        <ZText variant="caption" faint>
          {label}
        </ZText>
        <ZText variant="bodyMedium">{value || 'Not set'}</ZText>
      </View>
      {onEdit ? (
        <Pressable
          accessibilityLabel={`Edit ${label}`}
          accessibilityRole="button"
          hitSlop={10}
          onPress={onEdit}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
        >
          <Pencil size={16} />
          <ZText variant="label">Edit</ZText>
        </Pressable>
      ) : null}
    </View>
  );
}

function StepShell({
  step,
  children,
}: {
  step: number;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View
      key={step}
      entering={reduceMotion ? undefined : FadeInRight.duration(260)}
      style={{ gap: spacing.lg }}
    >
      {children}
    </Animated.View>
  );
}

export function OnboardingWizard() {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  const currentStep = useOnboardingStore((state) => state.currentStep);
  const setCurrentStep = useOnboardingStore((state) => state.setCurrentStep);
  const step1 = useOnboardingStore((state) => state.step1);
  const setStep1 = useOnboardingStore((state) => state.setStep1);
  const intentions = useOnboardingStore((state) => state.intentions);
  const toggleIntention = useOnboardingStore((state) => state.toggleIntention);
  const step3 = useOnboardingStore((state) => state.step3);
  const setStep3 = useOnboardingStore((state) => state.setStep3);
  const clearDraft = useOnboardingStore((state) => state.clearDraft);

  const [avatarUri, setAvatarUri] = useState<string | null>(step1.avatarUrl ?? null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [intentionError, setIntentionError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isOpeningDashboard, setIsOpeningDashboard] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [completedInfo, setCompletedInfo] = useState<{
    name: string | null;
    intentions: IntentionKey[];
    photoWarning: string | null;
  } | null>(null);

  const step1Form = useForm<OnboardingStep1Values>({
    resolver: zodResolver(onboardingStep1Schema),
    defaultValues: step1,
    mode: 'onBlur',
  });
  const step3Form = useForm<OnboardingStep3Values>({
    resolver: zodResolver(onboardingStep3Schema),
    defaultValues: step3,
    mode: 'onBlur',
  });
  const watchedFullName = useWatch({ control: step1Form.control, name: 'fullName' });
  const [moveInPeriod, setMoveInPeriod] = useState<MoveInPeriodKey>(step3.moveInPeriod);
  const [accommodationType, setAccommodationType] =
    useState<AccommodationTypeKey>(step3.accommodationType);

  const handlePickPhoto = async () => {
    setAvatarError(null);
    const result = await pickAvatarImage();
    if (result.error) setAvatarError(result.error);
    if (result.uri) setAvatarUri(result.uri);
  };

  const continueFromStep1 = step1Form.handleSubmit((values) => {
    setStep1({ ...values, avatarUrl: avatarUri ?? undefined });
    setCurrentStep(2);
  });

  const continueFromStep2 = () => {
    const parsed = onboardingStep2Schema.safeParse({ intentions });
    if (!parsed.success) {
      setIntentionError(parsed.error.issues[0]?.message ?? 'Choose at least one.');
      return;
    }
    setIntentionError(null);
    setCurrentStep(3);
  };

  const continueFromStep3 = step3Form.handleSubmit((values) => {
    setStep3({ ...values, moveInPeriod, accommodationType });
    setCurrentStep(4);
  });

  const skipStep3 = () => {
    const values = step3Form.getValues();
    setStep3({ ...values, moveInPeriod, accommodationType });
    setCurrentStep(4);
  };

  const handleComplete = async () => {
    if (!user) {
      setSaveError('You need to be signed in to finish setting up your profile.');
      return;
    }
    const draft: OnboardingDraft = { step1, intentions, step3 };
    setSaveError(null);
    setIsSaving(true);

    let photoWarning: string | null = null;
    let remoteAvatarUrl: string | undefined = isLocalFileUri(step1.avatarUrl)
      ? undefined
      : step1.avatarUrl;
    if (isLocalFileUri(step1.avatarUrl)) {
      try {
        remoteAvatarUrl = await uploadAvatar(user.id, step1.avatarUrl);
      } catch {
        photoWarning =
          'Your profile was saved, but the photo could not be uploaded. You can add it later from your profile.';
      }
    }

    const payload = buildCompletionPayload({
      ...draft,
      step1: { ...draft.step1, avatarUrl: remoteAvatarUrl },
    });

    try {
      const savedProfile = await completeOnboarding(
        user.id,
        payload.profile,
        payload.preferences,
      );
      queryClient.setQueryData(['profile', user.id], savedProfile);
      trackEvent('onboarding_completed', user.id);
    } catch {
      setIsSaving(false);
      setSaveError(
        'We could not save your profile. Check your connection and try again — nothing you entered has been lost.',
      );
      return;
    }

    await queryClient.invalidateQueries({ queryKey: ['user-preferences', user.id] });
    setIsSaving(false);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
    setCompletedInfo({
      name: firstNameOf(draft.step1.fullName),
      intentions: [...draft.intentions],
      photoWarning,
    });
    clearDraft();
  };

  const handleOpenDashboard = async () => {
    if (!user) {
      setDashboardError('Your sign-in session is missing. Sign in again to continue.');
      return;
    }

    setIsOpeningDashboard(true);
    setDashboardError(null);
    try {
      await queryClient.cancelQueries({ queryKey: ['profile', user.id] });
      const savedProfile = await fetchProfile(user.id);
      if (!savedProfile?.onboarding_completed_at) {
        setDashboardError(
          'The server still reports that your profile setup is incomplete. Please try saving your profile again.',
        );
        setIsOpeningDashboard(false);
        return;
      }

      queryClient.setQueryData(['profile', user.id], savedProfile);
      router.replace('/(tabs)');
    } catch {
      setDashboardError(
        'We could not verify your saved profile with the server. Check your connection and try again.',
      );
      setIsOpeningDashboard(false);
    }
  };

  if (completedInfo) {
    return (
      <StepShell step={5}>
        <View style={{ alignItems: 'center', gap: spacing.md, paddingTop: spacing.xl }}>
          <CheckCircle2 size={64} color={colors.success} />
          <ZText variant="display" align="center">
            {completedInfo.name ? `You’re in, ${completedInfo.name}.` : 'You’re in.'}
          </ZText>
          <ZText variant="body" muted align="center">
            Your ZONEST profile is ready
            {completedInfo.intentions.length > 0
              ? ` — built around: ${completedInfo.intentions.map(intentionLabel).join(', ')}.`
              : '.'}
          </ZText>
          {completedInfo.photoWarning ? (
            <ZText variant="bodyMedium" color={colors.warning} align="center">
              {completedInfo.photoWarning}
            </ZText>
          ) : null}
          {dashboardError ? (
            <ZText variant="bodyMedium" color={colors.error} align="center">
              {dashboardError}
            </ZText>
          ) : null}
        </View>
        <Button
          title={isOpeningDashboard ? 'Opening your dashboard…' : 'Go to your dashboard'}
          onPress={() => void handleOpenDashboard()}
          loading={isOpeningDashboard}
          accessibilityLabel="Go to your dashboard"
          leadingIcon={<Sparkles size={20} color={colors.onPrimary} />}
        />
      </StepShell>
    );
  }

  return (
    <>
      <Card padded>
        <ProgressSteps
          current={currentStep}
          total={4}
          label={`${STEP_TITLES[currentStep - 1]} · Step ${currentStep} of 4`}
        />
        <ZText variant="display" style={{ marginTop: spacing.md }}>
          {STEP_TITLES[currentStep - 1]}
        </ZText>
      </Card>

      {currentStep === 1 ? (
        <StepShell step={1}>
          <View style={{ alignItems: 'center', gap: spacing.sm }}>
            <Avatar uri={avatarUri} name={watchedFullName || step1.fullName} size={88} />
            <Pressable
              accessibilityLabel="Add profile photo"
              accessibilityRole="button"
              hitSlop={8}
              onPress={handlePickPhoto}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
            >
              <ImagePlus size={18} color={colors.primary} />
              <ZText variant="label" color={colors.primary}>
                {avatarUri ? 'Change photo' : 'Add a photo (optional)'}
              </ZText>
            </Pressable>
            {avatarError ? (
              <ZText variant="caption" color={colors.warning} align="center">
                {avatarError}
              </ZText>
            ) : null}
          </View>

          <Controller
            control={step1Form.control}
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
                error={step1Form.formState.errors.fullName?.message}
                returnKeyType="next"
              />
            )}
          />
          <Controller
            control={step1Form.control}
            name="phone"
            render={({ field }) => (
              <TextField
                label="Phone number (optional)"
                placeholder="+91 ..."
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                leadingIcon={<Phone size={20} color={colors.textMuted} />}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={step1Form.formState.errors.phone?.message}
                hint="Only shown to people you connect with — never in discovery."
                returnKeyType="next"
              />
            )}
          />
          <Controller
            control={step1Form.control}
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
                error={step1Form.formState.errors.city?.message}
                returnKeyType="next"
              />
            )}
          />
          <Controller
            control={step1Form.control}
            name="intro"
            render={({ field }) => (
              <TextField
                label="Short introduction (optional)"
                placeholder="A line or two about you"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={step1Form.formState.errors.intro?.message}
                multiline
                maxLength={280}
                returnKeyType="done"
              />
            )}
          />
          <Button title="Continue" onPress={continueFromStep1} accessibilityLabel="Continue to intentions" />
        </StepShell>
      ) : null}

      {currentStep === 2 ? (
        <StepShell step={2}>
          <ZText variant="bodyMedium" muted>
            Choose anything that applies. You can do more than one in ZONEST —
            most people start with a home, a person, or both.
          </ZText>
          <View style={{ gap: spacing.md }}>
            {INTENTIONS.map((option) => {
              const Icon = INTENTION_ICONS[option.key];
              const selected = intentions.includes(option.key);
              return (
                <SelectorCard
                  key={option.key}
                  title={option.title}
                  description={option.description}
                  selected={selected}
                  onPress={() => {
                    setIntentionError(null);
                    toggleIntention(option.key);
                  }}
                  icon={
                    <Icon
                      size={22}
                      color={selected ? colors.onPrimary : colors.primary}
                    />
                  }
                />
              );
            })}
          </View>
          {intentionError ? (
            <ZText variant="bodyMedium" color={colors.error} accessibilityLiveRegion="polite">
              {intentionError}
            </ZText>
          ) : null}
          <Button title="Continue" onPress={continueFromStep2} accessibilityLabel="Continue to home preferences" />
          <Button
            title="Back"
            variant="ghost"
            onPress={() => setCurrentStep(1)}
            accessibilityLabel="Back to about you"
          />
        </StepShell>
      ) : null}

      {currentStep === 3 ? (
        <StepShell step={3}>
          <ZText variant="bodyMedium" muted>
            A few essentials now — the detailed roommate lifestyle questions
            come later, in Phase 3. Everything here is optional.
          </ZText>
          <Controller
            control={step3Form.control}
            name="preferredCity"
            render={({ field }) => (
              <TextField
                label="Preferred city"
                placeholder="e.g. Vadodara"
                autoCapitalize="words"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={step3Form.formState.errors.preferredCity?.message}
              />
            )}
          />
          <Controller
            control={step3Form.control}
            name="preferredLocality"
            render={({ field }) => (
              <TextField
                label="Preferred locality"
                placeholder="e.g. Near Parul University, Waghodia"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={step3Form.formState.errors.preferredLocality?.message}
              />
            )}
          />
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Controller
                control={step3Form.control}
                name="budgetMinText"
                render={({ field }) => (
                  <TextField
                    label="Min budget ₹/mo"
                    placeholder="Optional"
                    keyboardType="number-pad"
                    leadingIcon={<Wallet size={18} color={colors.textMuted} />}
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={step3Form.formState.errors.budgetMinText?.message}
                  />
                )}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Controller
                control={step3Form.control}
                name="budgetMaxText"
                render={({ field }) => (
                  <TextField
                    label="Max budget ₹/mo"
                    placeholder="Optional"
                    keyboardType="number-pad"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={step3Form.formState.errors.budgetMaxText?.message}
                  />
                )}
              />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <ZText variant="label">When do you plan to move?</ZText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {MOVE_IN_PERIODS.map((option) => (
                <Chip
                  key={option.key}
                  label={option.label}
                  selected={moveInPeriod === option.key}
                  onPress={() => setMoveInPeriod(option.key)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <ZText variant="label">Accommodation you have in mind</ZText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {ACCOMMODATION_TYPES.map((option) => (
                <Chip
                  key={option.key}
                  label={option.label}
                  selected={accommodationType === option.key}
                  onPress={() => setAccommodationType(option.key)}
                />
              ))}
            </View>
          </View>

          <Button title="Continue" onPress={continueFromStep3} accessibilityLabel="Continue to review" />
          <Button
            title="Skip for now"
            variant="ghost"
            onPress={skipStep3}
            accessibilityLabel="Skip home preferences"
          />
          <Button
            title="Back"
            variant="ghost"
            onPress={() => setCurrentStep(2)}
            accessibilityLabel="Back to intentions"
          />
        </StepShell>
      ) : null}

      {currentStep === 4 ? (
        <StepShell step={4}>
          <Card>
            <SummaryRow label="Name" value={step1.fullName} onEdit={() => setCurrentStep(1)} />
            <SummaryRow label="City" value={step1.city} onEdit={() => setCurrentStep(1)} />
            <SummaryRow label="Phone" value={step1.phone} onEdit={() => setCurrentStep(1)} />
            <SummaryRow label="Introduction" value={step1.intro} onEdit={() => setCurrentStep(1)} />
            <SummaryRow
              label="Photo"
              value={
                step1.avatarUrl
                  ? isLocalFileUri(step1.avatarUrl)
                    ? 'Selected — uploads on save'
                    : 'Added'
                  : 'Not added'
              }
              onEdit={() => setCurrentStep(1)}
            />
          </Card>
          <Card>
            <SummaryRow
              label="What brings you to ZONEST"
              value={intentions.map(intentionLabel).join(', ')}
              onEdit={() => setCurrentStep(2)}
            />
            <SummaryRow
              label="Preferred city"
              value={step3.preferredCity}
              onEdit={() => setCurrentStep(3)}
            />
            <SummaryRow
              label="Preferred locality"
              value={step3.preferredLocality}
              onEdit={() => setCurrentStep(3)}
            />
            <SummaryRow
              label="Budget"
              value={`${formatBudget(step3.budgetMinText)} – ${formatBudget(step3.budgetMaxText)}`}
              onEdit={() => setCurrentStep(3)}
            />
            <SummaryRow
              label="Move-in"
              value={moveInPeriodLabel(step3.moveInPeriod)}
              onEdit={() => setCurrentStep(3)}
            />
            <SummaryRow
              label="Accommodation"
              value={accommodationTypeLabel(step3.accommodationType)}
              onEdit={() => setCurrentStep(3)}
            />
          </Card>

          {saveError ? (
            <ZText variant="bodyMedium" color={colors.error} accessibilityLiveRegion="polite">
              {saveError}
            </ZText>
          ) : null}

          <Button
            title="Complete profile"
            onPress={handleComplete}
            loading={isSaving}
            accessibilityLabel="Complete profile"
            leadingIcon={<ChevronRight size={20} color={colors.onPrimary} />}
          />
          <Button
            title="Back"
            variant="ghost"
            onPress={() => setCurrentStep(3)}
            accessibilityLabel="Back to home preferences"
          />
          <ZText variant="caption" faint align="center">
            You can change everything later from your profile.
          </ZText>
        </StepShell>
      ) : null}
    </>
  );
}
