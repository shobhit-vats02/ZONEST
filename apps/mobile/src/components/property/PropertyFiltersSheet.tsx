import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Switch, View } from 'react-native';
import { X } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/Controls';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import {
  FURNISHING_OPTIONS,
  LISTING_TYPES,
  OCCUPANCY_TYPES,
  PROPERTY_CATEGORIES,
} from '@/features/properties/propertyConstants';
import {
  countActiveFilters,
  createDefaultFilters,
  normalizeFilters,
  type PropertyFilters,
} from '@/features/properties/propertyFilters';
import { useAmenities } from '@/features/properties/usePropertyQueries';
import { toISODate } from '@/features/properties/visitUtils';
import { fetchLocationSuggestions } from '@/services/propertyService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

interface PropertyFiltersSheetProps {
  visible: boolean;
  initial: PropertyFilters;
  onClose: () => void;
  onApply: (filters: PropertyFilters) => void;
}

function toggleValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function ChipRow({
  values,
  selected,
  onToggle,
  labelFor,
}: {
  values: readonly string[];
  selected: string[];
  onToggle: (value: string) => void;
  labelFor: (value: string) => string;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      {values.map((value) => (
        <Chip
          key={value}
          label={labelFor(value)}
          selected={selected.includes(value)}
          onPress={() => onToggle(value)}
        />
      ))}
    </View>
  );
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
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        paddingVertical: spacing.sm,
      }}
    >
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <ZText variant="label" muted>
        {title.toUpperCase()}
      </ZText>
      {children}
    </View>
  );
}

export function PropertyFiltersSheet({
  visible,
  initial,
  onClose,
  onApply,
}: PropertyFiltersSheetProps) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<PropertyFilters>(initial);
  const [citySuggestions, setCitySuggestions] = useState<string[]>([]);
  const [localitySuggestions, setLocalitySuggestions] = useState<string[]>([]);
  const amenitiesQuery = useAmenities();

  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(initial);
  }

  useEffect(() => {
    if (!visible) return;
    const city = draft.city.trim();
    if (city.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      fetchLocationSuggestions(city, 'city')
        .then((values) => {
          if (!cancelled) setCitySuggestions(values);
        })
        .catch(() => undefined);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, draft.city]);

  useEffect(() => {
    if (!visible) return;
    const locality = draft.locality.trim();
    if (locality.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      fetchLocationSuggestions(locality, 'locality')
        .then((values) => {
          if (!cancelled) setLocalitySuggestions(values);
        })
        .catch(() => undefined);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, draft.locality]);

  const activeCount = countActiveFilters(draft);
  const amenities = amenitiesQuery.data ?? [];
  const bedroomOptions = [
    { label: 'Any', value: 'any' },
    { label: '1+', value: '1' },
    { label: '2+', value: '2' },
    { label: '3+', value: '3' },
  ];
  const bathroomOptions = [
    { label: 'Any', value: 'any' },
    { label: '1+', value: '1' },
    { label: '2+', value: '2' },
  ];
  const availableByDate = draft.availableBy ? new Date(`${draft.availableBy}T00:00:00`) : null;

  const apply = () => {
    onApply(normalizeFilters(draft));
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: spacing.md,
            paddingTop: spacing.md,
            paddingBottom: spacing.sm,
          }}
        >
          <ZText variant="subheading">Filters</ZText>
          <Pressable
            accessibilityLabel="Close filters"
            accessibilityRole="button"
            hitSlop={8}
            onPress={onClose}
            style={{
              width: 40,
              height: 40,
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <X size={20} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg }}
          keyboardShouldPersistTaps="handled"
        >
          <Section title="Location">
            <TextField
              label="City"
              placeholder="e.g. Vadodara"
              value={draft.city}
              onChangeText={(text) => {
                setDraft((prev) => ({ ...prev, city: text }));
                if (text.trim().length < 2) setCitySuggestions([]);
              }}
              accessibilityLabel="Filter by city"
            />
            {citySuggestions.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {citySuggestions.map((suggestion) => (
                  <Chip
                    key={suggestion}
                    label={suggestion}
                    selected={false}
                    onPress={() => setDraft((prev) => ({ ...prev, city: suggestion }))}
                  />
                ))}
              </View>
            ) : null}
            <TextField
              label="Locality / area"
              placeholder="e.g. Waghodia Road"
              value={draft.locality}
              onChangeText={(text) => {
                setDraft((prev) => ({ ...prev, locality: text }));
                if (text.trim().length < 2) setLocalitySuggestions([]);
              }}
              accessibilityLabel="Filter by locality"
            />
            {localitySuggestions.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {localitySuggestions.map((suggestion) => (
                  <Chip
                    key={suggestion}
                    label={suggestion}
                    selected={false}
                    onPress={() => setDraft((prev) => ({ ...prev, locality: suggestion }))}
                  />
                ))}
              </View>
            ) : null}
          </Section>

          <Section title="Monthly budget">
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Min ₹"
                  placeholder="Any"
                  keyboardType="numeric"
                  value={draft.minTotalText}
                  onChangeText={(text) => setDraft((prev) => ({ ...prev, minTotalText: text }))}
                  accessibilityLabel="Minimum monthly budget in rupees"
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Max ₹"
                  placeholder="Any"
                  keyboardType="numeric"
                  value={draft.maxTotalText}
                  onChangeText={(text) => setDraft((prev) => ({ ...prev, maxTotalText: text }))}
                  accessibilityLabel="Maximum monthly budget in rupees"
                />
              </View>
            </View>
            <ZText variant="caption" faint>
              Budget applies to the known monthly total — rent plus maintenance, electricity, water and internet when the
              owner lists them.
            </ZText>
          </Section>

          <Section title="Property type">
            <ChipRow
              values={PROPERTY_CATEGORIES.map((category) => category.key)}
              selected={draft.categories}
              labelFor={(value) =>
                PROPERTY_CATEGORIES.find((category) => category.key === value)?.label ?? value
              }
              onToggle={(value) =>
                setDraft((prev) => ({ ...prev, categories: toggleValue(prev.categories, value) }))
              }
            />
          </Section>

          <Section title="Offered as">
            <ChipRow
              values={LISTING_TYPES.map((type) => type.key)}
              selected={draft.listingTypes}
              labelFor={(value) =>
                LISTING_TYPES.find((type) => type.key === value)?.label ?? value
              }
              onToggle={(value) =>
                setDraft((prev) => ({ ...prev, listingTypes: toggleValue(prev.listingTypes, value) }))
              }
            />
          </Section>

          <Section title="Rooms">
            <ZText variant="label">Bedrooms</ZText>
            <SegmentedControl
              options={bedroomOptions}
              value={draft.bedroomsMin == null ? 'any' : String(draft.bedroomsMin)}
              onChange={(value) =>
                setDraft((prev) => ({
                  ...prev,
                  bedroomsMin: value === 'any' ? null : Number(value),
                }))
              }
              accessibilityLabel="Minimum bedrooms"
            />
            <ZText variant="label">Bathrooms</ZText>
            <SegmentedControl
              options={bathroomOptions}
              value={draft.bathroomsMin == null ? 'any' : String(draft.bathroomsMin)}
              onChange={(value) =>
                setDraft((prev) => ({
                  ...prev,
                  bathroomsMin: value === 'any' ? null : Number(value),
                }))
              }
              accessibilityLabel="Minimum bathrooms"
            />
          </Section>

          <Section title="Furnishing">
            <ChipRow
              values={FURNISHING_OPTIONS.map((item) => item.key)}
              selected={draft.furnishings}
              labelFor={(value) =>
                FURNISHING_OPTIONS.find((item) => item.key === value)?.label ?? value
              }
              onToggle={(value) =>
                setDraft((prev) => ({ ...prev, furnishings: toggleValue(prev.furnishings, value) }))
              }
            />
          </Section>

          <Section title="Occupancy">
            <ChipRow
              values={OCCUPANCY_TYPES.map((type) => type.key)}
              selected={draft.occupancyTypes}
              labelFor={(value) => OCCUPANCY_TYPES.find((type) => type.key === value)?.label ?? value}
              onToggle={(value) =>
                setDraft((prev) => ({ ...prev, occupancyTypes: toggleValue(prev.occupancyTypes, value) }))
              }
            />
          </Section>

          <Section title="Amenities">
            {amenities.length > 0 ? (
              <ChipRow
                values={amenities.map((amenity) => amenity.code)}
                selected={draft.amenityCodes}
                labelFor={(value) => amenities.find((amenity) => amenity.code === value)?.label ?? value}
                onToggle={(value) =>
                  setDraft((prev) => ({ ...prev, amenityCodes: toggleValue(prev.amenityCodes, value) }))
                }
              />
            ) : (
              <ZText variant="caption" muted>
                Amenity options appear once the catalogue is configured.
              </ZText>
            )}
          </Section>

          <Section title="Availability & fit">
            <ToggleRow
              label="Available now"
              hint="Homes with no future availability date, or available today"
              value={draft.availableNow}
              onChange={(value) => setDraft((prev) => ({ ...prev, availableNow: value }))}
            />
            <DateTimeField
              label="Available by"
              mode="date"
              value={availableByDate}
              minimumDate={new Date()}
              placeholder="Any date"
              onChange={(date) => setDraft((prev) => ({ ...prev, availableBy: toISODate(date) }))}
              accessibilityLabel="Filter homes available by this date"
            />
            {draft.availableBy ? (
              <Button
                title="Clear date"
                variant="ghost"
                onPress={() => setDraft((prev) => ({ ...prev, availableBy: null }))}
                accessibilityLabel="Clear available-by date"
              />
            ) : null}
            <ToggleRow
              label="Student friendly"
              value={draft.studentsOnly}
              onChange={(value) => setDraft((prev) => ({ ...prev, studentsOnly: value }))}
            />
            <ToggleRow
              label="Pets allowed or on request"
              value={draft.petFriendlyOnly}
              onChange={(value) => setDraft((prev) => ({ ...prev, petFriendlyOnly: value }))}
            />
          </Section>
        </ScrollView>

        <View
          style={{
            flexDirection: 'row',
            gap: spacing.sm,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.md,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <View style={{ flex: 1 }}>
            <Button
              title="Clear all"
              variant="secondary"
              onPress={() => setDraft(createDefaultFilters())}
              accessibilityLabel="Clear all filters"
            />
          </View>
          <View style={{ flex: 2 }}>
            <Button
              title={activeCount > 0 ? `Show results · ${activeCount} on` : 'Show results'}
              onPress={apply}
              accessibilityLabel="Apply filters and show results"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
