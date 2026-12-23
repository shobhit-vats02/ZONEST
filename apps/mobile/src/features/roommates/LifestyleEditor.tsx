import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Eye, EyeOff, ServerOff, Sparkles } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ScrollView, Switch, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card, Chip } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { lifestyleCompleteness } from './compatibility';
import {
  CLEANLINESS_LABELS,
  COOKING_FREQUENCIES,
  DRINKING_OPTIONS,
  FOOD_HABITS,
  GUEST_FREQUENCIES,
  NOISE_LABELS,
  OCCUPATION_OPTIONS,
  SHARING_OPTIONS,
  SLEEP_SCHEDULES,
  SMOKING_OPTIONS,
  SOCIAL_STYLES,
  STUDY_WORK_STYLES,
  WAKE_BUCKETS,
  type LifestyleOption,
} from './roommateConstants';
import type { LifestyleAnswers } from './roommateTypes';
import { useMyLifestyle } from './useRoommateQueries';
import { emptyLifestyleAnswers, readableRoommateError, upsertMyLifestyle } from '@/services/roommateService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

function Question({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <ZText variant="label">{title}</ZText>
      {hint ? (
        <ZText variant="caption" muted>
          {hint}
        </ZText>
      ) : null}
      {children}
    </View>
  );
}

/** Single-select chips; tapping the active chip clears to “not stated”. */
function SingleChoice({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: LifestyleOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  accessibilityLabel: string;
}) {
  return (
    <View accessibilityLabel={accessibilityLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      {options.map((option) => (
        <Chip
          key={option.key}
          label={option.label}
          selected={value === option.key}
          onPress={() => onChange(value === option.key ? null : option.key)}
        />
      ))}
    </View>
  );
}

function ScaleChoice({
  labels,
  value,
  onChange,
  accessibilityLabel,
}: {
  labels: Record<number, string>;
  value: number | null;
  onChange: (value: number | null) => void;
  accessibilityLabel: string;
}) {
  return (
    <View accessibilityLabel={accessibilityLabel} style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
        {[1, 2, 3, 4, 5].map((level) => (
          <View key={level} style={{ flex: 1 }}>
            <Chip
              label={String(level)}
              selected={value === level}
              onPress={() => onChange(value === level ? null : level)}
            />
          </View>
        ))}
      </View>
      <ZText variant="caption" faint>
        {value != null ? labels[value] : 'Tap a number — or leave unanswered'}
      </ZText>
    </View>
  );
}

function YesNoChoice({
  value,
  onChange,
  accessibilityLabel,
}: {
  value: boolean | null;
  onChange: (value: boolean | null) => void;
  accessibilityLabel: string;
}) {
  return (
    <View accessibilityLabel={accessibilityLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      <Chip label="Yes" selected={value === true} onPress={() => onChange(value === true ? null : true)} />
      <Chip label="No" selected={value === false} onPress={() => onChange(value === false ? null : false)} />
      <Chip label="Prefer not to say" selected={value == null} onPress={() => onChange(null)} />
    </View>
  );
}

export function LifestyleEditor() {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const lifestyleQuery = useMyLifestyle(userId);
  const [answers, setAnswers] = useState<LifestyleAnswers>(emptyLifestyleAnswers);
  const [intro, setIntro] = useState('');
  const [showInDiscovery, setShowInDiscovery] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Hydrate once from the server row (render-adjust pattern).
  if (userId && lifestyleQuery.isFetched && !hydrated) {
    setHydrated(true);
    const existing = lifestyleQuery.data;
    if (existing) {
      setAnswers({
        sleepSchedule: existing.sleepSchedule,
        wakeBucket: existing.wakeBucket,
        cleanliness: existing.cleanliness,
        studyWorkStyle: existing.studyWorkStyle,
        foodHabit: existing.foodHabit,
        cookingFrequency: existing.cookingFrequency,
        smoking: existing.smoking,
        drinking: existing.drinking,
        guestsFrequency: existing.guestsFrequency,
        socialStyle: existing.socialStyle,
        noiseTolerance: existing.noiseTolerance,
        sharingComfort: existing.sharingComfort,
        hasPets: existing.hasPets,
        petAllergy: existing.petAllergy,
        occupation: existing.occupation,
      });
      setIntro(existing.intro ?? '');
      setShowInDiscovery(existing.showInDiscovery);
    }
  }

  const saveMutation = useMutation({
    mutationFn: () =>
      upsertMyLifestyle({
        userId: userId as string,
        answers,
        showInDiscovery,
        intro: intro.trim() ? intro.trim() : null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-lifestyle', userId] });
      void queryClient.invalidateQueries({ queryKey: ['roommate-candidates', userId] });
      router.back();
    },
    onError: (err) => setSaveError(readableRoommateError(err, 'Couldn’t save your lifestyle profile.')),
  });

  const set = <K extends keyof LifestyleAnswers>(field: K, value: LifestyleAnswers[K]) => {
    setAnswers((prev) => ({ ...prev, [field]: value }));
  };

  const completeness = lifestyleCompleteness(answers);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/roommates'));

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="Lifestyle profile" onBack={back} />
        </View>
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<ServerOff size={28} color={colors.warning} />}
            title="Backend not connected yet"
            message={BACKEND_NOT_CONFIGURED_MESSAGE}
          />
        </View>
      </Screen>
    );
  }

  if (!userId) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="Lifestyle profile" onBack={back} />
        </View>
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<Sparkles size={28} color={colors.primary} />}
            title="Sign in to build your profile"
            message="Your lifestyle answers power compatibility scoring — they stay private until you turn on discovery visibility."
            action={<Button title="Sign in" onPress={() => router.push('/(auth)/login')} />}
          />
        </View>
      </Screen>
    );
  }

  if (lifestyleQuery.isLoading && !hydrated) {
    return (
      <Screen scrollable={false}>
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <Skeleton height={120} radius={radius.lg} />
          <Skeleton height={200} radius={radius.lg} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader
          title="Lifestyle profile"
          subtitle="How you actually live — the ZONEST matching signals"
          onBack={back}
        />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 150, gap: spacing.lg }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Card>
          <View style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <ZText variant="subheading">Profile completeness</ZText>
              <ZText variant="caption" muted>
                {`${Math.round(completeness * 100)}%`}
              </ZText>
            </View>
            <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceElevated, overflow: 'hidden' }}>
              <View style={{ width: `${Math.round(completeness * 100)}%`, height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary }} />
            </View>
            <ZText variant="caption" muted>
              Unanswered questions are scored conservatively (never as a perfect match) — honest answers, even “prefer not to say”, beat guessing.
            </ZText>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingTop: spacing.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 }}>
                {showInDiscovery ? <Eye size={20} color={colors.success} /> : <EyeOff size={20} color={colors.warning} />}
                <View style={{ flex: 1 }}>
                  <ZText variant="bodyMedium">Show me in roommate discovery</ZText>
                  <ZText variant="caption" muted>
                    {showInDiscovery
                      ? 'Opted-in members can see these answers and your name/city/budget.'
                      : 'Hidden — nobody can find you until you turn this on.'}
                  </ZText>
                </View>
              </View>
              <Switch
                value={showInDiscovery}
                onValueChange={setShowInDiscovery}
                accessibilityLabel="Show me in roommate discovery"
                accessibilityState={{ checked: showInDiscovery }}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
                thumbColor={colors.text}
              />
            </View>
          </View>
        </Card>

        <Question title="I am a…">
          <SingleChoice options={OCCUPATION_OPTIONS} value={answers.occupation} onChange={(v) => set('occupation', v)} accessibilityLabel="Occupation" />
        </Question>

        <Question title="Sleep schedule" hint="When do you usually sleep and wake?">
          <SingleChoice options={SLEEP_SCHEDULES} value={answers.sleepSchedule} onChange={(v) => set('sleepSchedule', v)} accessibilityLabel="Sleep schedule" />
          <SingleChoice options={WAKE_BUCKETS} value={answers.wakeBucket} onChange={(v) => set('wakeBucket', v)} accessibilityLabel="Wake-up time" />
        </Question>

        <Question title="Cleanliness — shared spaces" hint="Dishes in the sink, bathroom reckoning, common-area tidiness.">
          <ScaleChoice labels={CLEANLINESS_LABELS} value={answers.cleanliness} onChange={(v) => set('cleanliness', v)} accessibilityLabel="Cleanliness level 1 to 5" />
        </Question>

        <Question title="Study / work rhythm">
          <SingleChoice options={STUDY_WORK_STYLES} value={answers.studyWorkStyle} onChange={(v) => set('studyWorkStyle', v)} accessibilityLabel="Study or work rhythm" />
        </Question>

        <Question title="Food habits">
          <SingleChoice options={FOOD_HABITS} value={answers.foodHabit} onChange={(v) => set('foodHabit', v)} accessibilityLabel="Food habit" />
          <SingleChoice options={COOKING_FREQUENCIES} value={answers.cookingFrequency} onChange={(v) => set('cookingFrequency', v)} accessibilityLabel="Cooking frequency" />
        </Question>

        <Question title="Smoking">
          <SingleChoice options={SMOKING_OPTIONS} value={answers.smoking} onChange={(v) => set('smoking', v)} accessibilityLabel="Smoking habit" />
        </Question>

        <Question title="Drinking at home">
          <SingleChoice options={DRINKING_OPTIONS} value={answers.drinking} onChange={(v) => set('drinking', v)} accessibilityLabel="Drinking habit" />
        </Question>

        <Question title="Guests at home" hint="Friends/family visiting your shared place.">
          <SingleChoice options={GUEST_FREQUENCIES} value={answers.guestsFrequency} onChange={(v) => set('guestsFrequency', v)} accessibilityLabel="Guest frequency" />
        </Question>

        <Question title="Social style at home">
          <SingleChoice options={SOCIAL_STYLES} value={answers.socialStyle} onChange={(v) => set('socialStyle', v)} accessibilityLabel="Social style" />
        </Question>

        <Question title="Noise comfort" hint="Calls, music, friends chatting — how lively is okay?">
          <ScaleChoice labels={NOISE_LABELS} value={answers.noiseTolerance} onChange={(v) => set('noiseTolerance', v)} accessibilityLabel="Noise tolerance 1 to 5" />
        </Question>

        <Question title="Room sharing">
          <SingleChoice options={SHARING_OPTIONS} value={answers.sharingComfort} onChange={(v) => set('sharingComfort', v)} accessibilityLabel="Room sharing comfort" />
        </Question>

        <Question title="Do you have pets?">
          <YesNoChoice value={answers.hasPets} onChange={(v) => set('hasPets', v)} accessibilityLabel="Has pets" />
        </Question>

        <Question title="Do you have a pet allergy?">
          <YesNoChoice value={answers.petAllergy} onChange={(v) => set('petAllergy', v)} accessibilityLabel="Pet allergy" />
        </Question>

        <Question title="Your intro" hint="Shown to people you connect with — a line or two about you and what you’re looking for.">
          <TextField
            label="Intro (optional)"
            placeholder="Final-year design student, morning person, looking for a calm room near campus…"
            value={intro}
            onChangeText={setIntro}
            multiline
            numberOfLines={4}
            hint={`${intro.trim().length}/500`}
            accessibilityLabel="Your roommate intro"
          />
        </Question>

        <ZText variant="caption" faint>
          Budget range and preferred city come from your onboarding/profile preferences and are part of matching too — update them from your profile if they’ve changed.
        </ZText>

        {saveError ? (
          <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
            {saveError}
          </ZText>
        ) : null}
      </ScrollView>

      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: spacing.md,
          paddingTop: spacing.sm,
          paddingBottom: spacing.lg,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <Button
          title={saveMutation.isPending ? 'Saving…' : 'Save lifestyle profile'}
          onPress={() => {
            setSaveError(null);
            saveMutation.mutate();
          }}
          loading={saveMutation.isPending}
          accessibilityLabel="Save your lifestyle profile"
        />
      </View>
    </Screen>
  );
}
