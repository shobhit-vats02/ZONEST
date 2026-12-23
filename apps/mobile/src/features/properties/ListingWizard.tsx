import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image as ExpoImage } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  ServerOff,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';

import { AmenityIcon } from '@/components/property/AmenityIcon';
import { CostBreakdownCard } from '@/components/property/CostBreakdownCard';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Card';
import { ProgressSteps, Skeleton } from '@/components/ui/Controls';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import {
  ELECTRICITY_BILLING_OPTIONS,
  FURNISHING_OPTIONS,
  GUEST_POLICIES,
  IMAGE_CATEGORIES,
  LISTING_TYPES,
  OCCUPANCY_TYPES,
  PAYMENT_FREQUENCY_OPTIONS,
  PET_POLICIES,
  PROPERTY_CATEGORIES,
  SMOKING_POLICIES,
} from '@/features/properties/propertyConstants';
import {
  getKnownMonthlyTotal,
  type CostSource,
} from '@/features/properties/costBreakdown';
import type {
  DraftImage,
  ImageCategory,
  ListingFormValues,
  PropertyWithMedia,
} from '@/features/properties/propertyTypes';
import { useAmenities, usePropertyDetail } from '@/features/properties/usePropertyQueries';
import { useProfileQuery } from '@/features/profile/useProfileQueries';
import {
  validateListingForDraft,
  validateListingForPublish,
  validateListingStep,
  type FieldErrors,
} from '@/lib/propertyValidation';
import { saveListing } from '@/services/listingService';
import { fetchPropertyImages, propertyImagePublicUrl } from '@/services/propertyService';
import { toISODate } from '@/features/properties/visitUtils';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

const DRAFT_KEY = 'zonest.listing-draft.new.v1';
const MAX_PHOTOS = 12;
const STEP_TITLES = ['Basics', 'Location', 'Space', 'Costs & terms', 'Photos & review'];

function emptyValues(): ListingFormValues {
  return {
    title: '',
    description: '',
    category: '',
    listingType: '',
    addressLine: '',
    locality: '',
    city: '',
    state: '',
    postalCode: '',
    latitudeText: '',
    longitudeText: '',
    bedroomsText: '',
    bathroomsText: '',
    balconiesText: '',
    availableRoomsText: '',
    totalOccupancyText: '',
    currentOccupantsText: '',
    furnishing: '',
    floorText: '',
    totalFloorsText: '',
    parkingAvailable: false,
    liftAvailable: false,
    rentText: '',
    depositText: '',
    maintenanceText: '',
    electricityText: '',
    electricityBilling: 'actual_usage',
    waterText: '',
    internetText: '',
    otherRecurringText: '',
    oneTimeText: '',
    otherChargesNote: '',
    brokerageText: '',
    minDurationText: '',
    maxDurationText: '',
    rentNegotiable: false,
    depositNegotiable: false,
    paymentFrequency: 'monthly',
    availableFrom: '',
    utilitiesNote: '',
    occupancyType: '',
    studentFriendly: false,
    workingProfessionalsFriendly: false,
    familyFriendly: false,
    petPolicy: 'unknown',
    smokingPolicy: 'unknown',
    guestPolicy: 'unknown',
    cookingAllowed: true,
  };
}

function numOrNull(text: string): number | null {
  const trimmed = text.trim().replace(/,/g, '');
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function intOrNull(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function textOrEmpty(value: string | number | null | undefined): string {
  return value == null ? '' : String(value);
}

function valuesFromProperty(property: PropertyWithMedia): ListingFormValues {
  return {
    title: property.title,
    description: property.description ?? '',
    category: property.category,
    listingType: property.listing_type,
    addressLine: property.address_line ?? '',
    locality: property.locality ?? '',
    city: property.city,
    state: property.state ?? '',
    postalCode: property.postal_code ?? '',
    latitudeText: textOrEmpty(property.latitude),
    longitudeText: textOrEmpty(property.longitude),
    bedroomsText: textOrEmpty(property.bedrooms),
    bathroomsText: textOrEmpty(property.bathrooms),
    balconiesText: textOrEmpty(property.balconies),
    availableRoomsText: textOrEmpty(property.available_rooms),
    totalOccupancyText: textOrEmpty(property.total_occupancy),
    currentOccupantsText: textOrEmpty(property.current_occupants),
    furnishing: property.furnishing ?? '',
    floorText: textOrEmpty(property.floor_number),
    totalFloorsText: textOrEmpty(property.total_floors),
    parkingAvailable: property.parking_available,
    liftAvailable: property.lift_available,
    rentText: textOrEmpty(property.rent_monthly),
    depositText: textOrEmpty(property.deposit_amount),
    maintenanceText: textOrEmpty(property.maintenance_monthly),
    electricityText: textOrEmpty(property.electricity_monthly),
    electricityBilling: property.electricity_billing || 'actual_usage',
    waterText: textOrEmpty(property.water_monthly),
    internetText: textOrEmpty(property.internet_monthly),
    otherRecurringText: textOrEmpty(property.other_recurring_monthly),
    oneTimeText: textOrEmpty(property.one_time_charges),
    otherChargesNote: property.other_charges_note ?? '',
    brokerageText: textOrEmpty(property.brokerage_amount),
    minDurationText: textOrEmpty(property.min_rental_months),
    maxDurationText: textOrEmpty(property.max_rental_months),
    rentNegotiable: property.rent_negotiable,
    depositNegotiable: property.deposit_negotiable,
    paymentFrequency: property.payment_frequency || 'monthly',
    availableFrom: property.available_from ?? '',
    utilitiesNote: property.utilities_note ?? '',
    occupancyType: property.occupancy_type ?? '',
    studentFriendly: property.student_friendly,
    workingProfessionalsFriendly: property.working_professionals_friendly,
    familyFriendly: property.family_friendly,
    petPolicy: property.pet_policy ?? 'unknown',
    smokingPolicy: property.smoking_policy ?? 'unknown',
    guestPolicy: property.guest_policy ?? 'unknown',
    cookingAllowed: property.cooking_allowed ?? true,
  };
}

function ToggleRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.xs }}>
      <View style={{ flex: 1, gap: 2 }}>
        <ZText variant="bodyMedium">{label}</ZText>
        {hint ? (
          <ZText variant="caption" muted>
            {hint}
          </ZText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        accessibilityState={{ checked: value }}
        trackColor={{ false: colors.borderStrong, true: colors.primary }}
        thumbColor={colors.text}
      />
    </View>
  );
}

function SingleChips({
  options,
  value,
  onChange,
  accessibilityPrefix,
}: {
  options: readonly { key: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  accessibilityPrefix: string;
}) {
  void accessibilityPrefix;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      {options.map((option) => (
        <Chip
          key={option.key}
          label={option.label}
          selected={value === option.key}
          onPress={() => onChange(option.key)}
        />
      ))}
    </View>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <ZText variant="label" muted>
      {children}
    </ZText>
  );
}

export function ListingWizard({ propertyId }: { propertyId: string | null }) {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const profileQuery = useProfileQuery(userId);

  const [values, setValues] = useState<ListingFormValues>(emptyValues);
  const [amenityCodes, setAmenityCodes] = useState<string[]>([]);
  const [images, setImages] = useState<DraftImage[]>([]);
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const isEdit = Boolean(propertyId);
  const detailQuery = usePropertyDetail(propertyId);
  const imagesQuery = useQuery({
    queryKey: ['property-images', propertyId],
    queryFn: () => fetchPropertyImages(propertyId as string),
    enabled: Boolean(propertyId) && isSupabaseConfigured,
  });
  const amenitiesQuery = useAmenities();

  // Hydrate edit mode from the server listing (render-adjust pattern:
  // guarded by a ref so it runs exactly once per mount).
  if (
    propertyId &&
    detailQuery.data &&
    imagesQuery.isFetched &&
    !hydrated &&
    detailQuery.data.owner_id === userId
  ) {
    setHydrated(true);
    setValues(valuesFromProperty(detailQuery.data));
    setAmenityCodes(detailQuery.data.amenity_codes ?? []);
    const rows = imagesQuery.data ?? [];
    setImages(
      rows.map((row) => ({
        localUri: null,
        storagePath: row.storage_path,
        remoteUrl: propertyImagePublicUrl(row.storage_path),
        category: (row.category as ImageCategory) || 'other',
        isCover: row.is_cover,
      })),
    );
  }

  // Restore an autosaved "new listing" draft (values + amenities + step;
  // photos must be re-picked because local URIs don’t survive reliably).
  useEffect(() => {
    if (propertyId || draftRestored) return;
    let cancelled = false;
    AsyncStorage.getItem(DRAFT_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        try {
          const parsed = JSON.parse(raw) as {
            values?: Partial<ListingFormValues>;
            amenityCodes?: string[];
            step?: number;
          };
          if (parsed.values) setValues({ ...emptyValues(), ...parsed.values });
          if (Array.isArray(parsed.amenityCodes)) setAmenityCodes(parsed.amenityCodes);
          if (typeof parsed.step === 'number') setStep(Math.min(5, Math.max(1, parsed.step)));
        } catch {
          // Corrupt draft — start fresh.
        } finally {
          if (!cancelled) setDraftRestored(true);
        }
      })
      .catch(() => {
        if (!cancelled) setDraftRestored(true);
      });
    return () => {
      cancelled = true;
    };
  }, [propertyId, draftRestored]);

  // Autosave draft (new listings only), debounced.
  useEffect(() => {
    if (propertyId || !draftRestored) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(DRAFT_KEY, JSON.stringify({ values, amenityCodes, step })).catch(() => undefined);
    }, 600);
    return () => clearTimeout(timer);
  }, [propertyId, draftRestored, values, amenityCodes, step]);

  const setField = <K extends keyof ListingFormValues>(field: K, value: ListingFormValues[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

  const amenities = amenitiesQuery.data ?? [];

  const previewCostSource: CostSource & Parameters<typeof CostBreakdownCard>[0]['source'] = useMemo(() => {
    const base: CostSource = {
      rent_monthly: numOrNull(values.rentText) ?? 0,
      maintenance_monthly: numOrNull(values.maintenanceText),
      electricity_monthly: numOrNull(values.electricityText),
      water_monthly: numOrNull(values.waterText),
      internet_monthly: numOrNull(values.internetText),
      other_recurring_monthly: numOrNull(values.otherRecurringText),
      deposit_amount: numOrNull(values.depositText),
      one_time_charges: numOrNull(values.oneTimeText),
      brokerage_amount: numOrNull(values.brokerageText),
    };
    return {
      ...base,
      monthly_known_total: getKnownMonthlyTotal(base),
      deposit_amount: base.deposit_amount,
      one_time_charges: base.one_time_charges,
      brokerage_amount: base.brokerage_amount,
      rent_negotiable: values.rentNegotiable,
      deposit_negotiable: values.depositNegotiable,
      payment_frequency: values.paymentFrequency,
      min_rental_months: intOrNull(values.minDurationText),
      max_rental_months: intOrNull(values.maxDurationText),
      utilities_note: values.utilitiesNote.trim() ? values.utilitiesNote : null,
      other_charges_note: values.otherChargesNote.trim() ? values.otherChargesNote : null,
      electricity_billing: values.electricityBilling,
    };
  }, [values]);

  const publishProblems = useMemo(
    () => validateListingForPublish(values, images.length),
    [values, images.length],
  );

  const saveMutation = useMutation({
    mutationFn: (targetStatus: 'draft' | 'published') =>
      saveListing({
        userId: userId as string,
        propertyId,
        values,
        amenityCodes,
        images,
        targetStatus,
        ownerSnapshot: {
          displayName: profileQuery.data?.full_name ?? null,
          avatarUrl: profileQuery.data?.avatar_url ?? null,
        },
      }),
    onSuccess: async () => {
      if (!propertyId) await AsyncStorage.removeItem(DRAFT_KEY).catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: ['own-properties', userId] });
      void queryClient.invalidateQueries({ queryKey: ['properties'] });
      router.replace('/my-listings');
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : 'Couldn’t save this listing.';
      setSaveError(
        message.includes('Cannot publish yet') || message.includes('Cannot save a draft yet')
          ? message
          : `Couldn’t save: ${message}`,
      );
    },
  });

  const pickPhotos = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Photo access needed',
        permission.canAskAgain === false
          ? 'Photo access is turned off for ZONEST. Enable it in your device settings to add listing photos.'
          : 'Allow photo access so you can add photos of the home.',
      );
      return;
    }
    const remaining = MAX_PHOTOS - images.length;
    if (remaining <= 0) {
      Alert.alert('Photo limit reached', `A listing can have up to ${MAX_PHOTOS} photos.`);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.85,
    });
    if (result.canceled) return;
    const picked = result.assets.slice(0, remaining).map((asset, index) => ({
      localUri: asset.uri,
      storagePath: null,
      remoteUrl: null,
      category: 'exterior' as ImageCategory,
      isCover: images.length === 0 && index === 0,
    }));
    setImages((prev) =>
      prev.map((image, i) => (i === 0 && prev.length === 0 ? image : image)).concat(picked),
    );
  };

  const setCover = (index: number) => {
    setImages((prev) => prev.map((image, i) => ({ ...image, isCover: i === index })));
  };

  const removeImage = (index: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length > 0 && !next.some((image) => image.isCover)) {
        return next.map((image, i) => ({ ...image, isCover: i === 0 }));
      }
      return next;
    });
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const current = next[index];
      const swap = next[target];
      if (!current || !swap) return prev;
      next[index] = swap;
      next[target] = current;
      return next;
    });
  };

  const setImageCategory = (index: number, category: string) => {
    setImages((prev) =>
      prev.map((image, i) => (i === index ? { ...image, category: category as ImageCategory } : image)),
    );
  };

  const goNext = () => {
    const stepErrors = validateListingStep(step, values);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) return;
    setStep((current) => Math.min(5, current + 1));
  };

  const handleSave = (targetStatus: 'draft' | 'published') => {
    if (!userId) {
      router.push('/(auth)/login');
      return;
    }
    setSaveError(null);
    if (targetStatus === 'draft') {
      const problems = validateListingForDraft(values);
      if (problems.length > 0) {
        setSaveError(`Before saving a draft: ${problems.join(' ')}`);
        return;
      }
      if (images.length === 0) {
        // Drafts may have no photos yet; the service only requires a
        // cover when photos exist at save time — guard here for clarity.
      }
    } else if (publishProblems.length > 0) {
      setSaveError(`Before publishing: ${publishProblems.join(' ')}`);
      return;
    }
    saveMutation.mutate(targetStatus);
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/my-listings'));

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title={isEdit ? 'Edit listing' : 'List a home'} onBack={back} />
        </View>
        <View style={{ padding: spacing.md }}>
          <ZText variant="body" muted>
            {BACKEND_NOT_CONFIGURED_MESSAGE}
          </ZText>
          <ServerOff size={0} color="transparent" />
        </View>
      </Screen>
    );
  }

  if (!userId) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title={isEdit ? 'Edit listing' : 'List a home'} onBack={back} />
        </View>
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <ZText variant="body" muted>
            Sign in to {isEdit ? 'edit' : 'create'} a listing. Your draft steps stay on this device until you save.
          </ZText>
          <Button title="Sign in" onPress={() => router.push('/(auth)/login')} />
        </View>
      </Screen>
    );
  }

  if (isEdit && (detailQuery.isLoading || imagesQuery.isLoading)) {
    return (
      <Screen scrollable={false}>
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <Skeleton height={28} width="50%" />
          <Skeleton height={200} radius={radius.lg} />
          <Skeleton height={200} radius={radius.lg} />
        </View>
      </Screen>
    );
  }

  if (isEdit && detailQuery.data && detailQuery.data.owner_id !== userId) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="Edit listing" onBack={back} />
        </View>
        <View style={{ padding: spacing.md }}>
          <ZText variant="body" muted>
            This listing belongs to another owner, so only they can edit it.
          </ZText>
        </View>
      </Screen>
    );
  }

  const availableFromDate = values.availableFrom ? new Date(`${values.availableFrom}T00:00:00`) : null;

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader
          title={isEdit ? 'Edit listing' : 'List a home'}
          subtitle={`${STEP_TITLES[step - 1]} · step ${step} of 5`}
          onBack={back}
        />
        <ProgressSteps current={step - 1} total={5} label={`Step ${step}: ${STEP_TITLES[step - 1]}`} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: spacing.md, paddingBottom: 140, gap: spacing.md }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === 1 ? (
          <>
            <TextField
              label="Listing title"
              placeholder="Sunny 2BHK near Waghodia Road"
              value={values.title}
              onChangeText={(text) => setField('title', text)}
              error={errors.title}
              hint="Shown to tenants in search and on the home page."
              accessibilityLabel="Listing title"
            />
            <TextField
              label="Description"
              placeholder="Light, ventilation, who it suits, what’s nearby…"
              value={values.description}
              onChangeText={(text) => setField('description', text)}
              error={errors.description}
              multiline
              numberOfLines={5}
              hint={`${values.description.trim().length} characters · at least 20 to publish`}
              accessibilityLabel="Listing description"
            />
            <SectionLabel>Property type</SectionLabel>
            <SingleChips
              options={PROPERTY_CATEGORIES}
              value={values.category}
              onChange={(value) => setField('category', value)}
              accessibilityPrefix="Property category"
            />
            {errors.category ? (
              <ZText variant="caption" color={colors.error}>
                {errors.category}
              </ZText>
            ) : null}
            <SectionLabel>Offered as</SectionLabel>
            <SingleChips
              options={LISTING_TYPES}
              value={values.listingType}
              onChange={(value) => setField('listingType', value)}
              accessibilityPrefix="How the space is offered"
            />
            {errors.listingType ? (
              <ZText variant="caption" color={colors.error}>
                {errors.listingType}
              </ZText>
            ) : null}
          </>
        ) : null}

        {step === 2 ? (
          <>
            <TextField
              label="Address line"
              placeholder="Building / street address (shown on the listing)"
              value={values.addressLine}
              onChangeText={(text) => setField('addressLine', text)}
              accessibilityLabel="Address line"
            />
            <TextField
              label="Locality / area"
              placeholder="e.g. Waghodia Road"
              value={values.locality}
              onChangeText={(text) => setField('locality', text)}
              accessibilityLabel="Locality or area"
            />
            <TextField
              label="City"
              placeholder="e.g. Vadodara"
              value={values.city}
              onChangeText={(text) => setField('city', text)}
              error={errors.city}
              accessibilityLabel="City"
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="State"
                  placeholder="Gujarat"
                  value={values.state}
                  onChangeText={(text) => setField('state', text)}
                  accessibilityLabel="State"
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="PIN code"
                  placeholder="390019"
                  keyboardType="numeric"
                  value={values.postalCode}
                  onChangeText={(text) => setField('postalCode', text)}
                  error={errors.postalCode}
                  accessibilityLabel="PIN code"
                />
              </View>
            </View>
            <ZText variant="caption" muted>
              Optional map coordinates help future map views. Leave blank if you don’t know them.
            </ZText>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Latitude (optional)"
                  keyboardType="numeric"
                  value={values.latitudeText}
                  onChangeText={(text) => setField('latitudeText', text)}
                  error={errors.latitudeText}
                  accessibilityLabel="Latitude"
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Longitude (optional)"
                  keyboardType="numeric"
                  value={values.longitudeText}
                  onChangeText={(text) => setField('longitudeText', text)}
                  error={errors.longitudeText}
                  accessibilityLabel="Longitude"
                />
              </View>
            </View>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField label="Bedrooms" keyboardType="numeric" placeholder="2" value={values.bedroomsText} onChangeText={(t) => setField('bedroomsText', t)} error={errors.bedroomsText} accessibilityLabel="Bedrooms" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Bathrooms" keyboardType="numeric" placeholder="2" value={values.bathroomsText} onChangeText={(t) => setField('bathroomsText', t)} error={errors.bathroomsText} accessibilityLabel="Bathrooms" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Balconies" keyboardType="numeric" placeholder="1" value={values.balconiesText} onChangeText={(t) => setField('balconiesText', t)} error={errors.balconiesText} accessibilityLabel="Balconies" />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField label="Rooms available" keyboardType="numeric" placeholder="1" value={values.availableRoomsText} onChangeText={(t) => setField('availableRoomsText', t)} error={errors.availableRoomsText} hint="For room listings" accessibilityLabel="Available rooms" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Total occupancy" keyboardType="numeric" placeholder="3" value={values.totalOccupancyText} onChangeText={(t) => setField('totalOccupancyText', t)} error={errors.totalOccupancyText} accessibilityLabel="Total occupancy" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Occupied now" keyboardType="numeric" placeholder="1" value={values.currentOccupantsText} onChangeText={(t) => setField('currentOccupantsText', t)} error={errors.currentOccupantsText} accessibilityLabel="Current occupants" />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField label="Floor" keyboardType="numeric" placeholder="3" value={values.floorText} onChangeText={(t) => setField('floorText', t)} error={errors.floorText} accessibilityLabel="Floor number" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Total floors" keyboardType="numeric" placeholder="5" value={values.totalFloorsText} onChangeText={(t) => setField('totalFloorsText', t)} error={errors.totalFloorsText} accessibilityLabel="Total floors in building" />
              </View>
            </View>
            <SectionLabel>Furnishing</SectionLabel>
            <SingleChips
              options={FURNISHING_OPTIONS}
              value={values.furnishing}
              onChange={(value) => setField('furnishing', value)}
              accessibilityPrefix="Furnishing"
            />
            <ToggleRow label="Parking available" value={values.parkingAvailable} onChange={(v) => setField('parkingAvailable', v)} />
            <ToggleRow label="Lift available" value={values.liftAvailable} onChange={(v) => setField('liftAvailable', v)} />
          </>
        ) : null}

        {step === 4 ? (
          <>
            <TextField label="Monthly rent (₹)" keyboardType="numeric" placeholder="8500" value={values.rentText} onChangeText={(t) => setField('rentText', t)} error={errors.rentText} hint="Required. Tenants filter by rent + the recurring charges below." accessibilityLabel="Monthly rent in rupees" />
            <TextField label="Security deposit (₹)" keyboardType="numeric" placeholder="17000" value={values.depositText} onChangeText={(t) => setField('depositText', t)} error={errors.depositText} accessibilityLabel="Security deposit in rupees" />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField label="Maintenance / month (₹)" keyboardType="numeric" placeholder="500" value={values.maintenanceText} onChangeText={(t) => setField('maintenanceText', t)} error={errors.maintenanceText} accessibilityLabel="Monthly maintenance charge" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Electricity estimate / month (₹)" keyboardType="numeric" placeholder="800" value={values.electricityText} onChangeText={(t) => setField('electricityText', t)} error={errors.electricityText} accessibilityLabel="Monthly electricity estimate" />
              </View>
            </View>
            <SectionLabel>Electricity billing</SectionLabel>
            <SingleChips
              options={ELECTRICITY_BILLING_OPTIONS}
              value={values.electricityBilling}
              onChange={(value) => setField('electricityBilling', value)}
              accessibilityPrefix="Electricity billing"
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField label="Water / month (₹)" keyboardType="numeric" placeholder="300" value={values.waterText} onChangeText={(t) => setField('waterText', t)} error={errors.waterText} accessibilityLabel="Monthly water charge" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Internet / month (₹)" keyboardType="numeric" placeholder="499" value={values.internetText} onChangeText={(t) => setField('internetText', t)} error={errors.internetText} accessibilityLabel="Monthly internet charge" />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField label="Other recurring / month (₹)" keyboardType="numeric" placeholder="0" value={values.otherRecurringText} onChangeText={(t) => setField('otherRecurringText', t)} error={errors.otherRecurringText} accessibilityLabel="Other monthly recurring charges" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="One-time charges (₹)" keyboardType="numeric" placeholder="1000" value={values.oneTimeText} onChangeText={(t) => setField('oneTimeText', t)} error={errors.oneTimeText} hint="e.g. move-in cleaning" accessibilityLabel="One-time charges" />
              </View>
            </View>
            <TextField label="Notes on other charges" placeholder="What the one-time/other charges cover" value={values.otherChargesNote} onChangeText={(t) => setField('otherChargesNote', t)} accessibilityLabel="Notes on other charges" />
            <TextField
              label="Intermediary charge, if any (₹)"
              keyboardType="numeric"
              placeholder="Leave blank for a broker-free listing"
              value={values.brokerageText}
              onChangeText={(t) => setField('brokerageText', t)}
              error={errors.brokerageText}
              hint="ZONEST is broker-free. If anyone is charging a fee for this listing, declare it here — it will be shown to tenants."
              accessibilityLabel="Declared intermediary charge in rupees"
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField label="Minimum stay (months)" keyboardType="numeric" placeholder="6" value={values.minDurationText} onChangeText={(t) => setField('minDurationText', t)} error={errors.minDurationText} accessibilityLabel="Minimum rental duration in months" />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label="Maximum stay (months)" keyboardType="numeric" placeholder="12" value={values.maxDurationText} onChangeText={(t) => setField('maxDurationText', t)} error={errors.maxDurationText} accessibilityLabel="Maximum rental duration in months" />
              </View>
            </View>
            <SectionLabel>Payment frequency</SectionLabel>
            <SingleChips
              options={PAYMENT_FREQUENCY_OPTIONS}
              value={values.paymentFrequency}
              onChange={(value) => setField('paymentFrequency', value)}
              accessibilityPrefix="Payment frequency"
            />
            <ToggleRow label="Rent negotiable" value={values.rentNegotiable} onChange={(v) => setField('rentNegotiable', v)} />
            <ToggleRow label="Deposit negotiable" value={values.depositNegotiable} onChange={(v) => setField('depositNegotiable', v)} />
            <DateTimeField
              label="Available from"
              mode="date"
              value={availableFromDate}
              minimumDate={new Date()}
              placeholder="Available now (no date)"
              onChange={(date) => setField('availableFrom', toISODate(date))}
              accessibilityLabel="Date the home becomes available"
            />
            {values.availableFrom ? (
              <Button title="Clear availability date" variant="ghost" onPress={() => setField('availableFrom', '')} accessibilityLabel="Clear availability date" />
            ) : null}
            <TextField label="Utilities note" placeholder="e.g. Electricity at actuals, water included" value={values.utilitiesNote} onChangeText={(t) => setField('utilitiesNote', t)} accessibilityLabel="Utilities note" />
          </>
        ) : null}

        {step === 5 ? (
          <>
            <SectionLabel>Photos ({images.length}/{MAX_PHOTOS})</SectionLabel>
            <ZText variant="caption" muted>
              Add honest photos of every room. The starred photo is the cover tenants see first. Use arrows to reorder.
            </ZText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {images.map((image, index) => {
                const uri = image.remoteUrl ?? image.localUri;
                return (
                  <View
                    key={`${image.storagePath ?? image.localUri ?? 'img'}-${index}`}
                    style={{ width: 104, gap: spacing.xs }}
                  >
                    <View style={{ position: 'relative' }}>
                      {uri ? (
                        <ExpoImage
                          source={{ uri }}
                          style={{ width: 104, height: 104, borderRadius: radius.md }}
                          contentFit="cover"
                          accessibilityLabel={`Listing photo ${index + 1}`}
                        />
                      ) : (
                        <View style={{ width: 104, height: 104, borderRadius: radius.md, backgroundColor: colors.surfaceElevated }} />
                      )}
                      <Pressable
                        accessibilityLabel={image.isCover ? 'Current cover photo' : `Make photo ${index + 1} the cover`}
                        accessibilityRole="button"
                        accessibilityState={{ selected: image.isCover }}
                        hitSlop={4}
                        onPress={() => setCover(index)}
                        style={{
                          position: 'absolute',
                          top: 6,
                          left: 6,
                          width: 32,
                          height: 32,
                          borderRadius: radius.pill,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: image.isCover ? colors.primary : colors.surfaceElevated,
                          borderWidth: 1,
                          borderColor: colors.border,
                        }}
                      >
                        <Star size={16} color={image.isCover ? colors.onPrimary : colors.textMuted} fill={image.isCover ? colors.onPrimary : 'none'} />
                      </Pressable>
                      <Pressable
                        accessibilityLabel={`Remove photo ${index + 1}`}
                        accessibilityRole="button"
                        hitSlop={4}
                        onPress={() => removeImage(index)}
                        style={{
                          position: 'absolute',
                          top: 6,
                          right: 6,
                          width: 32,
                          height: 32,
                          borderRadius: radius.pill,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: colors.surfaceElevated,
                          borderWidth: 1,
                          borderColor: colors.border,
                        }}
                      >
                        <X size={16} color={colors.error} />
                      </Pressable>
                      {image.isCover ? (
                        <View
                          style={{
                            position: 'absolute',
                            bottom: 6,
                            left: 6,
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderRadius: radius.pill,
                            backgroundColor: colors.primary,
                          }}
                        >
                          <ZText variant="caption" color={colors.onPrimary} style={{ fontSize: 10, lineHeight: 13 }}>
                            Cover
                          </ZText>
                        </View>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Pressable
                        accessibilityLabel={`Move photo ${index + 1} earlier`}
                        accessibilityRole="button"
                        hitSlop={6}
                        disabled={index === 0}
                        onPress={() => moveImage(index, -1)}
                        style={{ opacity: index === 0 ? 0.35 : 1, padding: 4 }}
                      >
                        <ArrowLeft size={16} color={colors.primary} />
                      </Pressable>
                      <Pressable
                        accessibilityLabel={`Move photo ${index + 1} later`}
                        accessibilityRole="button"
                        hitSlop={6}
                        disabled={index === images.length - 1}
                        onPress={() => moveImage(index, 1)}
                        style={{ opacity: index === images.length - 1 ? 0.35 : 1, padding: 4 }}
                      >
                        <ArrowRight size={16} color={colors.primary} />
                      </Pressable>
                    </View>
                    <SingleChips
                      options={IMAGE_CATEGORIES}
                      value={image.category}
                      onChange={(value) => setImageCategory(index, value)}
                      accessibilityPrefix={`Category for photo ${index + 1}`}
                    />
                  </View>
                );
              })}
              {images.length < MAX_PHOTOS ? (
                <Pressable
                  accessibilityLabel="Add photos"
                  accessibilityRole="button"
                  onPress={pickPhotos}
                  style={{
                    width: 104,
                    height: 104,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderStyle: 'dashed',
                    borderColor: colors.borderStrong,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: spacing.xs,
                  }}
                >
                  <ImagePlus size={26} color={colors.primary} />
                  <ZText variant="caption" muted>
                    Add photos
                  </ZText>
                </Pressable>
              ) : null}
            </View>
            {images.length === 0 ? (
              <ZText variant="caption" color={colors.warning}>
                Add at least one photo before publishing. Drafts can be saved without photos.
              </ZText>
            ) : null}
            {!isEdit ? (
              <ZText variant="caption" faint>
                Note: photos are uploaded when you save. Draft text autosaves on this device; photos need to be re-added if you close the app before saving.
              </ZText>
            ) : null}

            <SectionLabel>Amenities</SectionLabel>
            {amenities.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {amenities.map((amenity) => {
                  const selected = amenityCodes.includes(amenity.code);
                  return (
                    <Pressable
                      key={amenity.id}
                      accessibilityLabel={`${amenity.label} amenity`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() =>
                        setAmenityCodes((prev) =>
                          selected ? prev.filter((code) => code !== amenity.code) : [...prev, amenity.code],
                        )
                      }
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        minHeight: 44,
                        paddingHorizontal: spacing.sm,
                        borderRadius: radius.pill,
                        backgroundColor: selected ? colors.primary : colors.surfaceElevated,
                        borderWidth: 1,
                        borderColor: selected ? colors.primary : colors.border,
                      }}
                    >
                      <AmenityIcon code={amenity.code} size={16} color={selected ? colors.onPrimary : colors.primary} />
                      <ZText variant="caption" color={selected ? colors.onPrimary : colors.text} style={{ fontSize: 12, lineHeight: 16 }}>
                        {amenity.label}
                      </ZText>
                      {selected ? <Check size={14} color={colors.onPrimary} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <ZText variant="caption" muted>
                Amenity options load from the catalogue once configured.
              </ZText>
            )}

            <SectionLabel>Who this home suits</SectionLabel>
            <ToggleRow label="Student friendly" value={values.studentFriendly} onChange={(v) => setField('studentFriendly', v)} />
            <ToggleRow label="Working professionals friendly" value={values.workingProfessionalsFriendly} onChange={(v) => setField('workingProfessionalsFriendly', v)} />
            <ToggleRow label="Family friendly" value={values.familyFriendly} onChange={(v) => setField('familyFriendly', v)} />
            <SectionLabel>Occupancy offered</SectionLabel>
            <SingleChips
              options={OCCUPANCY_TYPES}
              value={values.occupancyType}
              onChange={(value) => setField('occupancyType', value)}
              accessibilityPrefix="Occupancy type"
            />
            <SectionLabel>Pets</SectionLabel>
            <SingleChips options={PET_POLICIES} value={values.petPolicy} onChange={(v) => setField('petPolicy', v)} accessibilityPrefix="Pet policy" />
            <SectionLabel>Smoking</SectionLabel>
            <SingleChips options={SMOKING_POLICIES} value={values.smokingPolicy} onChange={(v) => setField('smokingPolicy', v)} accessibilityPrefix="Smoking policy" />
            <SectionLabel>Guests</SectionLabel>
            <SingleChips options={GUEST_POLICIES} value={values.guestPolicy} onChange={(v) => setField('guestPolicy', v)} accessibilityPrefix="Guest policy" />
            <ToggleRow label="Cooking allowed" value={values.cookingAllowed} onChange={(v) => setField('cookingAllowed', v)} />

            <SectionLabel>Review — how tenants will see costs</SectionLabel>
            <CostBreakdownCard source={previewCostSource} />
            {publishProblems.length > 0 ? (
              <View style={{ gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.warning }}>
                <ZText variant="label" color={colors.warning}>
                  BEFORE YOU CAN PUBLISH
                </ZText>
                {publishProblems.map((problem) => (
                  <ZText key={problem} variant="caption">
                    {`• ${problem}`}
                  </ZText>
                ))}
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center' }}>
                <Check size={18} color={colors.success} />
                <ZText variant="caption" color={colors.success}>
                  Ready to publish.
                </ZText>
              </View>
            )}
          </>
        ) : null}

        {saveError ? (
          <View
            style={{
              padding: spacing.sm,
              borderRadius: radius.md,
              backgroundColor: colors.errorSurface,
              borderWidth: 1,
              borderColor: colors.error,
              gap: spacing.xs,
            }}
          >
            <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
              {saveError}
            </ZText>
            <ZText variant="caption" muted>
              {isEdit
                ? 'Your edits are still in this form — fix the issue and save again.'
                : 'Your draft is autosaved on this device. Fix the issue and save again.'}
            </ZText>
          </View>
        ) : null}
      </ScrollView>

      {/* Footer nav */}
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
          gap: spacing.sm,
        }}
      >
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {step > 1 ? (
            <View style={{ flex: 1 }}>
              <Button title="Back" variant="secondary" onPress={() => setStep((current) => Math.max(1, current - 1))} accessibilityLabel="Go to previous step" />
            </View>
          ) : null}
          {step < 5 ? (
            <View style={{ flex: 2 }}>
              <Button title="Continue" onPress={goNext} accessibilityLabel="Continue to next step" />
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              title={saveMutation.isPending ? 'Saving…' : 'Save draft'}
              variant="secondary"
              loading={saveMutation.isPending}
              onPress={() => handleSave('draft')}
              accessibilityLabel="Save this listing as a draft"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              title={saveMutation.isPending ? 'Publishing…' : 'Publish listing'}
              loading={saveMutation.isPending}
              onPress={() => handleSave('published')}
              accessibilityLabel="Publish this listing"
            />
          </View>
        </View>
        {!isEdit ? (
          <Pressable
            accessibilityLabel="Discard autosaved draft"
            accessibilityRole="button"
            hitSlop={6}
            onPress={() => {
              Alert.alert('Discard draft?', 'Your autosaved listing text on this device will be cleared.', [
                { text: 'Keep draft', style: 'cancel' },
                {
                  text: 'Discard',
                  style: 'destructive',
                  onPress: () => {
                    AsyncStorage.removeItem(DRAFT_KEY).catch(() => undefined);
                    setValues(emptyValues());
                    setAmenityCodes([]);
                    setImages([]);
                    setStep(1);
                    setSaveError(null);
                  },
                },
              ]);
            }}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40 }}
          >
            <Trash2 size={15} color={colors.error} />
            <ZText variant="caption" color={colors.error}>
              Discard autosaved draft
            </ZText>
          </Pressable>
        ) : null}
      </View>
    </Screen>
  );
}
