import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image as ExpoImage } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bath,
  BedDouble,
  Building2,
  Car,
  Check,
  DoorOpen,
  Flag,
  Heart,
  MapPin,
  Share2,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, Share, ScrollView, View } from 'react-native';

import { AmenityChip } from '@/components/property/AmenityIcon';
import { CostBreakdownCard } from '@/components/property/CostBreakdownCard';
import { PropertyArtwork } from '@/components/property/PropertyArtwork';
import { PropertyCard } from '@/components/property/PropertyCard';
import { EnquirySheet, ReportSheet, VisitSchedulerSheet } from '@/components/property/EngagementSheets';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { isSupabaseConfigured } from '@/constants/config';
import { DEMO_MODE_ENABLED, isDemoPropertyId } from '@/demo/demoData';
import { useDemoSavedStore } from '@/demo/demoSavedStore';
import { useAuthStore } from '@/features/auth/authStore';
import {
  PET_POLICIES,
  PROPERTY_STATUS_LABELS,
  SMOKING_POLICIES,
  GUEST_POLICIES,
  categoryLabel,
  furnishingLabel,
  listingTypeLabel,
  policyLabel,
} from '@/features/properties/propertyConstants';
import { MAX_COMPARE_ITEMS, useCompareStore } from '@/features/properties/compareStore';
import { formatAvailability } from '@/features/properties/comparison';
import { formatINR } from '@/features/properties/costBreakdown';
import {
  usePropertyDetail,
  useSavedPropertyIds,
  useSlotsForProperty,
} from '@/features/properties/usePropertyQueries';
import {
  fetchPropertyImages,
  fetchSimilarProperties,
  propertyImagePublicUrl,
  toggleSavedProperty,
} from '@/services/propertyService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      {icon}
      <ZText variant="caption" muted style={{ flex: 1 }}>
        {label}
      </ZText>
      <ZText variant="bodyMedium">{value}</ZText>
    </View>
  );
}

function ChipLabel({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: spacing.sm,
        paddingVertical: 5,
        borderRadius: radius.pill,
        backgroundColor: colors.surfaceElevated,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <ZText variant="caption" style={{ fontSize: 12, lineHeight: 16 }}>
        {children}
      </ZText>
    </View>
  );
}

export function PropertyDetail({ id }: { id: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const [galleryIndex, setGalleryIndex] = useState(0);
  const [unavailableImageIds, setUnavailableImageIds] = useState<string[]>([]);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [visitOpen, setVisitOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const detailQuery = usePropertyDetail(id);
  const property = detailQuery.data ?? null;
  const demoSavedIds = useDemoSavedStore((state) => state.ids);
  const toggleDemoSaved = useDemoSavedStore((state) => state.toggle);

  const imagesQuery = useQuery({
    queryKey: ['property-images', id],
    queryFn: () => fetchPropertyImages(id),
    enabled: Boolean(id) && isSupabaseConfigured && !isDemoPropertyId(id),
  });
  const images = useMemo(
    () =>
      (imagesQuery.data ?? []).map((image) => ({
        ...image,
        url: propertyImagePublicUrl(image.storage_path),
      })),
    [imagesQuery.data],
  );

  const similarQuery = useQuery({
    queryKey: ['similar-properties', id],
    queryFn: () => fetchSimilarProperties(property as NonNullable<typeof property>, 6),
    enabled: Boolean(property) && isSupabaseConfigured,
  });

  const slotsQuery = useSlotsForProperty(id);
  const savedIdsQuery = useSavedPropertyIds(userId);
  const savedIds = useMemo(() => new Set(savedIdsQuery.data ?? []), [savedIdsQuery.data]);
  const compareIds = useCompareStore((state) => state.ids);
  const toggleCompare = useCompareStore((state) => state.toggle);

  const isOwner = Boolean(property && userId && property.owner_id === userId);

  const saveMutation = useMutation({
    mutationFn: () => toggleSavedProperty(userId as string, id, savedIds.has(id)),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['saved-property-ids', userId] });
      const previous = queryClient.getQueryData<string[]>(['saved-property-ids', userId]) ?? [];
      const next = previous.includes(id) ? previous.filter((item) => item !== id) : [id, ...previous];
      queryClient.setQueryData(['saved-property-ids', userId], next);
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(['saved-property-ids', userId], context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-property-ids', userId] });
      void queryClient.invalidateQueries({ queryKey: ['saved-properties', userId] });
    },
  });

  const requireSignIn = () => router.push('/(auth)/login');

  const handleShare = async () => {
    if (!property) return;
    try {
      await Share.share({
        title: property.title,
        message: `${property.title} — ${formatINR(property.monthly_known_total)}/month in ${property.locality ?? property.city}. See it on ZONEST.`,
      });
    } catch {
      // User dismissed the share sheet.
    }
  };

  if (!isSupabaseConfigured && !(DEMO_MODE_ENABLED && isDemoPropertyId(id))) {
    return (
      <Screen>
        <EmptyState
          icon={<Building2 size={28} color={colors.warning} />}
          title="Backend not connected"
          message="Connect Supabase (see docs/SETUP_SUPABASE.md) to browse real homes."
          action={<Button title="Go back" variant="secondary" onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <Screen scrollable={false}>
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <Skeleton height={320} radius={radius.lg} />
          <Skeleton height={28} width="70%" />
          <Skeleton height={18} width="45%" />
          <Skeleton height={180} radius={radius.lg} />
        </View>
      </Screen>
    );
  }

  if (detailQuery.isError || !property) {
    return (
      <Screen>
        <EmptyState
          icon={<Sparkles size={28} color={colors.error} />}
          title="This home isn’t available"
          message="The listing may have been paused, rented out, or removed by its owner."
          action={<Button title="Back to discover" onPress={() => router.replace('/(tabs)/discover')} />}
        />
      </Screen>
    );
  }

  const isSaved = property.isDemo
    ? demoSavedIds.includes(property.id)
    : savedIds.has(property.id);
  const isCompared = compareIds.includes(property.id);
  const amenityPairs = property.amenity_codes.map((code, index) => ({
    code,
    label: property.amenity_labels[index] ?? code,
  }));
  const galleryImages: { id: string; url: string | null }[] = images.map(({ id, url }) => ({ id, url }));
  if (galleryImages.length === 0 && property.isDemo && property.cover_image_url) {
    galleryImages.push({ id: property.id, url: property.cover_image_url });
  }

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right', 'bottom']}>
      <View style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: 130 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Gallery */}
          <View>
            {galleryImages.length > 0 ? (
              <>
                <FlatList
                  data={galleryImages}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(item) => item.id}
                  onMomentumScrollEnd={(event) => {
                    const index = Math.round(
                      event.nativeEvent.contentOffset.x / event.nativeEvent.layoutMeasurement.width,
                    );
                    setGalleryIndex(index);
                  }}
                  renderItem={({ item }) => (
                    <View style={{ width: '100%', height: 320, backgroundColor: colors.surfaceElevated }}>
                      {item.url && !unavailableImageIds.includes(item.id) ? (
                        <ExpoImage
                          source={{ uri: item.url }}
                          style={{ width: '100%', height: '100%' }}
                          contentFit="cover"
                          transition={200}
                          onError={() =>
                            setUnavailableImageIds((current) =>
                              current.includes(item.id) ? current : [...current, item.id],
                            )
                          }
                          accessibilityLabel={`Photo of ${property.title}`}
                        />
                      ) : (
                        <PropertyArtwork
                          label={property.isDemo ? 'ILLUSTRATIVE SAMPLE' : 'PHOTO UNAVAILABLE'}
                        />
                      )}
                    </View>
                  )}
                />
                <View
                  style={{
                    position: 'absolute',
                    bottom: spacing.md,
                    right: spacing.md,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    backgroundColor: colors.surfaceElevated,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <ZText variant="caption" style={{ fontSize: 12, lineHeight: 16 }}>
                    {`${Math.min(galleryIndex + 1, galleryImages.length)} / ${galleryImages.length}`}
                  </ZText>
                </View>
              </>
            ) : (
              <View
                style={{
                  height: 260,
                }}
              >
                <PropertyArtwork label="THE OWNER HASN’T ADDED PHOTOS" />
              </View>
            )}

            {/* Top bar over gallery */}
            <View
              style={{
                position: 'absolute',
                top: spacing.md,
                left: spacing.md,
                right: spacing.md,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Pressable
                accessibilityLabel="Go back"
                accessibilityRole="button"
                onPress={() => router.back()}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: radius.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.surfaceElevated,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <ArrowLeft size={22} color={colors.text} />
              </Pressable>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Pressable
                  accessibilityLabel="Share this home"
                  accessibilityRole="button"
                  onPress={handleShare}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: radius.pill,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.surfaceElevated,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Share2 size={20} color={colors.text} />
                </Pressable>
                {!isOwner ? (
                  <Pressable
                    accessibilityLabel={isSaved ? `Remove ${property.title} from saved` : `Save ${property.title}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSaved }}
                    onPress={() =>
                      property.isDemo
                        ? toggleDemoSaved(property.id)
                        : userId
                          ? saveMutation.mutate()
                          : requireSignIn()
                    }
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: radius.pill,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.surfaceElevated,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Heart size={20} color={isSaved ? colors.error : colors.text} fill={isSaved ? colors.error : 'none'} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>

          <View style={{ padding: spacing.md, gap: spacing.lg }}>
            {/* Title block */}
            <View style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
                <ZText variant="heading" style={{ flex: 1 }}>
                  {property.title}
                </ZText>
                {property.status !== 'published' ? (
                  <ChipLabel>{PROPERTY_STATUS_LABELS[property.status] ?? property.status}</ChipLabel>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <MapPin size={15} color={colors.textFaint} />
                <ZText variant="body" muted>
                  {[property.locality, property.city, property.state, property.postal_code]
                    .filter(Boolean)
                    .join(', ')}
                </ZText>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xs }}>
                {property.isDemo ? <ChipLabel>DEMO SAMPLE · NOT A LIVE LISTING</ChipLabel> : null}
                <ChipLabel>
                  {property.isDemo ? 'Illustrative dates only' : formatAvailability(property)}
                </ChipLabel>
                <ChipLabel>{categoryLabel(property.category)}</ChipLabel>
                <ChipLabel>{listingTypeLabel(property.listing_type)}</ChipLabel>
                {property.furnishing ? <ChipLabel>{furnishingLabel(property.furnishing)}</ChipLabel> : null}
                {property.student_friendly ? <ChipLabel>Student friendly</ChipLabel> : null}
                {property.working_professionals_friendly ? <ChipLabel>Working professionals</ChipLabel> : null}
                {property.family_friendly ? <ChipLabel>Family friendly</ChipLabel> : null}
              </View>

              {property.isDemo ? (
                <Card>
                  <ZText variant="caption" muted>
                    Fictional demonstration listing. Rent, address, photos, amenities and availability are illustrative only; no owner identity or live vacancy is represented. Enquiries and visits are disabled for sample listings.
                  </ZText>
                </Card>
              ) : null}
              {property.deposit_amount != null ? (
                <ZText variant="caption" faint>
                  {`Deposit ${formatINR(property.deposit_amount)} · ${property.isDemo ? 'illustrative terms' : formatAvailability(property)}`}
                </ZText>
              ) : null}
            </View>

            <CostBreakdownCard source={property} />

            {/* Configuration */}
            <Card>
              <View style={{ gap: spacing.sm }}>
                <ZText variant="subheading">The space</ZText>
                {property.bedrooms != null ? (
                  <InfoRow icon={<BedDouble size={18} color={colors.primary} />} label="Bedrooms" value={String(property.bedrooms)} />
                ) : null}
                {property.bathrooms != null ? (
                  <InfoRow icon={<Bath size={18} color={colors.primary} />} label="Bathrooms" value={String(property.bathrooms)} />
                ) : null}
                {property.balconies != null ? (
                  <InfoRow icon={<DoorOpen size={18} color={colors.primary} />} label="Balconies" value={String(property.balconies)} />
                ) : null}
                {property.available_rooms != null ? (
                  <InfoRow icon={<DoorOpen size={18} color={colors.primary} />} label="Rooms available now" value={String(property.available_rooms)} />
                ) : null}
                {property.total_occupancy != null ? (
                  <InfoRow
                    icon={<Building2 size={18} color={colors.primary} />}
                    label="Occupancy"
                    value={`${property.current_occupants ?? 0} of ${property.total_occupancy} spots filled`}
                  />
                ) : null}
                {property.floor_number != null ? (
                  <InfoRow
                    icon={<Building2 size={18} color={colors.primary} />}
                    label="Floor"
                    value={`${property.floor_number}${property.total_floors ? ` of ${property.total_floors}` : ''}`}
                  />
                ) : null}
                <InfoRow icon={<Car size={18} color={colors.primary} />} label="Parking" value={property.parking_available ? 'Available' : 'Not available'} />
                <InfoRow icon={<ArrowLeftRight size={18} color={colors.primary} />} label="Lift" value={property.lift_available ? 'Available' : 'Not available'} />
                <InfoRow icon={<UtensilsCrossed size={18} color={colors.primary} />} label="Cooking" value={property.cooking_allowed == null ? 'Ask owner' : property.cooking_allowed ? 'Allowed' : 'Not allowed'} />
              </View>
            </Card>

            {/* Amenities */}
            {amenityPairs.length > 0 ? (
              <Card>
                <View style={{ gap: spacing.sm }}>
                  <ZText variant="subheading">Amenities</ZText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    {amenityPairs.map((pair) => (
                      <AmenityChip key={pair.code} code={pair.code} label={pair.label} />
                    ))}
                  </View>
                </View>
              </Card>
            ) : null}

            {/* House rules */}
            <Card>
              <View style={{ gap: spacing.sm }}>
                <ZText variant="subheading">Good to know</ZText>
                <InfoRow icon={<Sparkles size={18} color={colors.primary} />} label="Pets" value={policyLabel(PET_POLICIES, property.pet_policy)} />
                <InfoRow icon={<Sparkles size={18} color={colors.primary} />} label="Smoking" value={policyLabel(SMOKING_POLICIES, property.smoking_policy)} />
                <InfoRow icon={<Sparkles size={18} color={colors.primary} />} label="Guests" value={policyLabel(GUEST_POLICIES, property.guest_policy)} />
                {property.address_line ? (
                  <InfoRow icon={<MapPin size={18} color={colors.primary} />} label="Address" value={property.address_line} />
                ) : null}
              </View>
            </Card>

            {/* Description */}
            {property.description ? (
              <Card>
                <View style={{ gap: spacing.sm }}>
                  <ZText variant="subheading">About this home</ZText>
                  <ZText variant="body">{property.description}</ZText>
                </View>
              </Card>
            ) : null}

            {/* Owner */}
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                {property.owner_avatar_url ? (
                  <ExpoImage
                    source={{ uri: property.owner_avatar_url }}
                    style={{ width: 52, height: 52, borderRadius: radius.pill }}
                    contentFit="cover"
                    accessibilityLabel={`Profile photo of ${property.owner_display_name ?? 'the owner'}`}
                  />
                ) : (
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: radius.pill,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.surfaceElevated,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <ZText variant="subheading" color={colors.primary}>
                      {(property.owner_display_name ?? 'Owner').slice(0, 1).toUpperCase()}
                    </ZText>
                  </View>
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <ZText variant="bodyMedium">
                    {isOwner ? 'You (owner)' : (property.owner_display_name ?? 'Home owner')}
                  </ZText>
                  <ZText variant="caption" muted>
                    Listed on ZONEST · Contact stays inside the app until you choose otherwise
                  </ZText>
                </View>
              </View>
            </Card>

            {/* Similar */}
            {similarQuery.data && similarQuery.data.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <ZText variant="subheading">Similar homes</ZText>
                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.md }}
                  data={similarQuery.data}
                  keyExtractor={(item) => `similar-${item.id}`}
                  renderItem={({ item }) => (
                    <View style={{ width: 248 }}>
                      <PropertyCard
                        property={item}
                        variant="grid"
                        onPress={() => router.push(`/property/${item.id}`)}
                        isSaved={savedIds.has(item.id)}
                        onToggleSave={() => (userId ? saveMutation.mutate() : requireSignIn())}
                        isCompared={compareIds.includes(item.id)}
                        onToggleCompare={() => toggleCompare(item.id)}
                        compareDisabled={compareIds.length >= MAX_COMPARE_ITEMS}
                      />
                    </View>
                  )}
                />
              </View>
            ) : null}

            {!isOwner && !property.isDemo ? (
              <Pressable
                accessibilityLabel="Report this listing"
                accessibilityRole="button"
                onPress={() => setReportOpen(true)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', paddingVertical: spacing.xs }}
              >
                <Flag size={16} color={colors.textFaint} />
                <ZText variant="caption" faint>
                  Report this listing
                </ZText>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>

        {/* Sticky actions */}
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
          {property.isDemo ? (
            <View style={{ gap: spacing.xs }}>
              <ZText variant="bodyMedium" color={colors.primary}>Sample listing</ZText>
              <ZText variant="caption" muted>
                Enquiries and visit requests are disabled for fictional demo homes.
              </ZText>
              <Pressable
                accessibilityLabel={isCompared ? 'Remove from comparison' : 'Add to comparison'}
                accessibilityRole="button"
                accessibilityState={{ selected: isCompared }}
                onPress={() => toggleCompare(property.id)}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44 }}
              >
                {isCompared ? <Check size={16} color={colors.primary} /> : <ArrowLeftRight size={16} color={colors.primary} />}
                <ZText variant="caption" color={colors.primary}>
                  {isCompared ? 'In comparison — tap to remove' : `Compare with up to ${MAX_COMPARE_ITEMS - compareIds.length} more`}
                </ZText>
              </Pressable>
            </View>
          ) : isOwner ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
              <ZText variant="caption" muted style={{ flex: 1 }}>
                This is your listing. Tenants see it exactly as published.
              </ZText>
              <Button
                title="Manage listing"
                onPress={() => router.push(`/my-listings/${property.id}`)}
                accessibilityLabel="Manage and edit this listing"
              />
            </View>
          ) : (
            <>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Button
                    title="Enquire"
                    onPress={() => setEnquiryOpen(true)}
                    accessibilityLabel={`Enquire about ${property.title}`}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    title="Schedule visit"
                    variant="secondary"
                    onPress={() => setVisitOpen(true)}
                    accessibilityLabel={`Schedule a visit to ${property.title}`}
                  />
                </View>
              </View>
              <Pressable
                accessibilityLabel={isCompared ? 'Remove from comparison' : 'Add to comparison'}
                accessibilityRole="button"
                accessibilityState={{ selected: isCompared }}
                onPress={() => toggleCompare(property.id)}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44 }}
              >
                {isCompared ? <Check size={16} color={colors.primary} /> : <ArrowLeftRight size={16} color={colors.primary} />}
                <ZText variant="caption" color={colors.primary}>
                  {isCompared ? 'In comparison — tap to remove' : `Compare with up to ${MAX_COMPARE_ITEMS - compareIds.length} more`}
                </ZText>
              </Pressable>
            </>
          )}
        </View>
      </View>

      <EnquirySheet
        visible={enquiryOpen}
        property={property}
        userId={userId}
        onClose={() => setEnquiryOpen(false)}
        onRequireSignIn={requireSignIn}
      />
      <VisitSchedulerSheet
        visible={visitOpen}
        property={property}
        userId={userId}
        slots={slotsQuery.data ?? []}
        onClose={() => setVisitOpen(false)}
        onRequireSignIn={requireSignIn}
      />
      <ReportSheet
        visible={reportOpen}
        property={property}
        userId={userId}
        onClose={() => setReportOpen(false)}
        onRequireSignIn={requireSignIn}
      />
    </Screen>
  );
}
