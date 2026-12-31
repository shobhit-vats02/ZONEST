import { Image as ExpoImage } from 'expo-image';
import {
  ArrowLeftRight,
  Bath,
  BedDouble,
  CalendarClock,
  Check,
  CircleAlert,
  Heart,
  Images,
  MapPin,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ZText } from '@/components/ui/ZText';
import { PropertyArtwork } from '@/components/property/PropertyArtwork';
import { formatINR, formatMonthlyCost, getAdditionalRecurringTotal, hasBrokerageCharge } from '@/features/properties/costBreakdown';
import { formatAvailability } from '@/features/properties/comparison';
import {
  PROPERTY_STATUS_LABELS,
  categoryLabel,
  furnishingLabel,
} from '@/features/properties/propertyConstants';
import type { PropertyWithMedia } from '@/features/properties/propertyTypes';
import { radius, spacing } from '@/theme/tokens';
import { DEMO_BADGE } from '@/demo/demoConfig';
import { useTheme } from '@/theme/ThemeContext';

interface PropertyCardProps {
  property: PropertyWithMedia;
  onPress: () => void;
  isSaved?: boolean;
  onToggleSave?: () => void;
  isCompared?: boolean;
  onToggleCompare?: () => void;
  compareDisabled?: boolean;
  variant?: 'list' | 'grid';
}

export function PropertyCard({
  property,
  onPress,
  isSaved = false,
  onToggleSave,
  isCompared = false,
  onToggleCompare,
  compareDisabled = false,
  variant = 'list',
}: PropertyCardProps) {
  const { colors } = useTheme();
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const isGrid = variant === 'grid';
  const mediaHeight = isGrid ? 208 : 190;
  const additional = getAdditionalRecurringTotal(property);
  const showSave = Boolean(onToggleSave);
  const imageUnavailable =
    Boolean(property.cover_image_url) && failedImageUrl === property.cover_image_url;
  const availabilityLabel =
    property.isDemo
      ? 'Sample dates only · not verified'
      : property.status !== 'published'
      ? (PROPERTY_STATUS_LABELS[property.status] ?? property.status)
      : formatAvailability(property);

  return (
    <Animated.View
      style={[
        {
          position: 'relative',
          borderRadius: radius.lg,
          overflow: 'hidden',
          backgroundColor: `${colors.surface}F2`,
          borderWidth: 1,
          borderColor: colors.borderStrong,
          shadowColor: colors.shadow,
          shadowOpacity: 0.12,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 8 },
          elevation: 5,
        },
        animatedStyle,
      ]}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 18,
          right: 18,
          top: 0,
          height: 1,
          zIndex: 3,
          backgroundColor: `${colors.text}38`,
        }}
      />
      <Pressable
        accessibilityLabel={`${property.title}, ${formatMonthlyCost(property.monthly_known_total)}, ${property.locality ?? ''} ${property.city}`}
        accessibilityRole="button"
        onPress={onPress}
        onPressIn={() => {
          if (!reduceMotion) {
            // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are mutable by design.
            scale.value = withSpring(0.985, { damping: 16, stiffness: 360 });
          }
        }}
        onPressOut={() => {
          if (!reduceMotion) {
            // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are mutable by design.
            scale.value = withSpring(1, { damping: 16, stiffness: 320 });
          }
        }}
        style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
      >
        <View style={{ height: mediaHeight, backgroundColor: colors.surfaceElevated }}>
          {property.cover_image_url && !imageUnavailable ? (
            <ExpoImage
              source={{ uri: property.cover_image_url }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              transition={250}
              onError={() => setFailedImageUrl(property.cover_image_url)}
              accessibilityLabel={`Photo of ${property.title}`}
            />
          ) : (
            <PropertyArtwork
              label={
                property.isDemo
                  ? 'ILLUSTRATIVE SAMPLE'
                  : property.cover_image_url
                    ? 'PHOTO UNAVAILABLE'
                    : 'NO OWNER PHOTOS'
              }
            />
          )}
          {property.cover_image_url && !imageUnavailable ? (
            <LinearGradient
              colors={['#05070A00', '#05070A22', '#05070AD9']}
              locations={[0, 0.58, 1]}
              style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 82 }}
              pointerEvents="none"
            />
          ) : null}
          {property.image_count > 1 ? (
            <View
              style={{
                position: 'absolute',
                top: spacing.sm,
                right: spacing.sm + 44,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                borderRadius: radius.pill,
                paddingHorizontal: spacing.sm,
                paddingVertical: 5,
                backgroundColor: '#05070ABF',
                borderWidth: 1,
                borderColor: '#FFFFFF38',
              }}
            >
              <Images size={13} color="#FFFFFF" />
              <ZText variant="caption" color="#FFFFFF" style={{ fontSize: 11, lineHeight: 14 }}>
                {property.image_count}
              </ZText>
            </View>
          ) : null}
          <View
            style={{
              position: 'absolute',
              top: spacing.sm,
              left: spacing.sm,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: spacing.sm,
              paddingVertical: 4,
              borderRadius: radius.pill,
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <CalendarClock size={13} color={colors.primary} />
            <ZText variant="caption" style={{ fontSize: 11, lineHeight: 14 }}>
              {availabilityLabel}
            </ZText>
          </View>
          {property.isDemo ? (
            <View
              style={{
                position: 'absolute',
                top: spacing.sm,
                left: 116,
                paddingHorizontal: spacing.sm,
                paddingVertical: 4,
                borderRadius: radius.pill,
                backgroundColor: colors.primary,
                borderWidth: 1,
                borderColor: colors.primary,
              }}
            >
              <ZText variant="caption" color={colors.onPrimary} style={{ fontSize: 10, lineHeight: 12 }}>
                {DEMO_BADGE}
              </ZText>
            </View>
          ) : null}
        </View>

        <View style={{ padding: spacing.md, gap: spacing.xs }}>
        <ZText variant={isGrid ? 'bodyMedium' : 'subheading'} numberOfLines={isGrid ? 1 : 2}>
          {property.title}
        </ZText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <MapPin size={14} color={colors.textFaint} />
          <ZText variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>
            {[property.locality, property.city].filter(Boolean).join(', ')}
          </ZText>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, flexWrap: 'wrap' }}>
          <ZText variant={isGrid ? 'bodyMedium' : 'subheading'} color={colors.primary}>
            {formatMonthlyCost(property.monthly_known_total)}
          </ZText>
          {additional > 0 ? (
            <ZText variant="caption" muted>
              {`incl. ${formatINR(additional)} charges`}
            </ZText>
          ) : null}
        </View>

        {!isGrid ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              {property.bedrooms != null ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <BedDouble size={15} color={colors.textMuted} />
                  <ZText variant="caption" muted>
                    {`${property.bedrooms} bed${property.bedrooms === 1 ? '' : 's'}`}
                  </ZText>
                </View>
              ) : null}
              {property.bathrooms != null ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Bath size={15} color={colors.textMuted} />
                  <ZText variant="caption" muted>
                    {`${property.bathrooms} bath${property.bathrooms === 1 ? '' : 's'}`}
                  </ZText>
                </View>
              ) : null}
              {property.furnishing ? (
                <ZText variant="caption" muted>
                  {furnishingLabel(property.furnishing)}
                </ZText>
              ) : null}
            </View>

            {property.amenity_labels.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {property.amenity_labels.slice(0, 3).map((label) => (
                  <View
                    key={label}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 3,
                      borderRadius: radius.pill,
                      backgroundColor: colors.surfaceElevated,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <ZText variant="caption" style={{ fontSize: 11, lineHeight: 14 }}>
                      {label}
                    </ZText>
                  </View>
                ))}
                {property.amenity_labels.length > 3 ? (
                  <ZText variant="caption" faint>
                    {`+${property.amenity_labels.length - 3} more`}
                  </ZText>
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <ZText variant="caption" faint numberOfLines={1} style={{ flex: 1 }}>
            {categoryLabel(property.category)}
          </ZText>
          {hasBrokerageCharge(property) ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <CircleAlert size={13} color={colors.warning} />
              <ZText variant="caption" color={colors.warning}>
                Intermediary charge declared
              </ZText>
            </View>
          ) : null}
        </View>
        </View>
      </Pressable>
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: mediaHeight,
        }}
      >
        {onToggleCompare ? (
          <Pressable
            accessibilityLabel={isCompared ? `Remove ${property.title} from comparison` : `Add ${property.title} to compare`}
            accessibilityRole="button"
            accessibilityState={{ selected: isCompared, disabled: compareDisabled && !isCompared }}
            hitSlop={6}
            onPress={onToggleCompare}
            style={{
              position: 'absolute',
              bottom: spacing.sm,
              left: spacing.sm,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              minHeight: 36,
              paddingHorizontal: spacing.sm,
              borderRadius: radius.pill,
              backgroundColor: isCompared ? colors.primary : colors.surfaceElevated,
              borderWidth: 1,
              borderColor: isCompared ? colors.primary : colors.border,
              opacity: compareDisabled && !isCompared ? 0.55 : 1,
            }}
          >
            {isCompared ? (
              <Check size={15} color={colors.onPrimary} />
            ) : (
              <ArrowLeftRight size={15} color={colors.primary} />
            )}
            <ZText
              variant="caption"
              style={{ fontSize: 12, lineHeight: 16 }}
              color={isCompared ? colors.onPrimary : colors.text}
            >
              {isCompared ? 'Comparing' : 'Compare'}
            </ZText>
          </Pressable>
        ) : null}
        {showSave ? (
          <Pressable
            accessibilityLabel={isSaved ? `Remove ${property.title} from saved` : `Save ${property.title}`}
            accessibilityRole="button"
            accessibilityState={{ selected: isSaved }}
            hitSlop={6}
            onPress={onToggleSave}
            style={{
              position: 'absolute',
              top: spacing.sm,
              right: spacing.sm,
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
            <Heart
              size={20}
              color={isSaved ? colors.error : colors.text}
              fill={isSaved ? colors.error : 'none'}
            />
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}
