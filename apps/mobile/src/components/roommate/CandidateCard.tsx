import { Image as ExpoImage } from 'expo-image';
import { Check, Clock3, MapPin, MessageCircle, UserPlus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ZText } from '@/components/ui/ZText';
import type { CompatibilityResult } from '@/features/roommates/compatibility';
import { scoreLabel, type CandidateConnectionState } from '@/features/roommates/connectionState';
import { optionLabel, OCCUPATION_OPTIONS } from '@/features/roommates/roommateConstants';
import type { RoommateCandidate } from '@/features/roommates/roommateTypes';
import { formatINR } from '@/features/properties/costBreakdown';
import { radius, spacing } from '@/theme/tokens';
import { DEMO_BADGE } from '@/demo/demoConfig';
import { useTheme } from '@/theme/ThemeContext';

interface CandidateCardProps {
  candidate: RoommateCandidate;
  result: CompatibilityResult;
  connectionState: CandidateConnectionState;
  onView: () => void;
  onSendRequest: () => void;
  onAccept: () => void;
  onDecline: () => void;
  onCancel: () => void;
  onMessage: () => void;
  busy?: boolean;
}

function budgetText(candidate: RoommateCandidate): string | null {
  const min = candidate.inputs.budgetMinMonthly;
  const max = candidate.inputs.budgetMaxMonthly;
  if (min == null && max == null) return null;
  if (min != null && max != null) return `${formatINR(min)}–${formatINR(max)}/mo`;
  if (max != null) return `Up to ${formatINR(max)}/mo`;
  return `From ${formatINR(min)}/mo`;
}

export function CandidateCard({
  candidate,
  result,
  connectionState,
  onView,
  onSendRequest,
  onAccept,
  onDecline,
  onCancel,
  onMessage,
  busy = false,
}: CandidateCardProps) {
  const { colors } = useTheme();
  const name = candidate.displayName ?? 'ZONEST member';
  const firstName = name.split(' ')[0] ?? name;
  const budget = budgetText(candidate);
  const lowData = result.completeness < 0.5;

  return (
    <Pressable
      accessibilityLabel={`${name}, ${scoreLabel(result.totalScore)}, ${result.totalScore} percent compatible`}
      accessibilityRole="button"
      onPress={onView}
      style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
    >
      <Card>
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            {candidate.avatarUrl ? (
              <ExpoImage
                source={{ uri: candidate.avatarUrl }}
                style={{ width: 56, height: 56, borderRadius: radius.pill }}
                contentFit="cover"
                accessibilityLabel={`Profile photo of ${name}`}
              />
            ) : (
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: radius.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.surfaceElevated,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <ZText variant="subheading" color={colors.primary}>
                  {(firstName.slice(0, 1) || '?').toUpperCase()}
                </ZText>
              </View>
            )}
            <View style={{ flex: 1, gap: 2 }}>
              <ZText variant="subheading" numberOfLines={1}>
                {name}
              </ZText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <MapPin size={13} color={colors.textFaint} />
                <ZText variant="caption" muted numberOfLines={1}>
                  {[candidate.city, candidate.preferredLocality].filter(Boolean).join(' · ') || 'City not stated'}
                </ZText>
              </View>
              <ZText variant="caption" muted numberOfLines={1}>
                {[
                  optionLabel(OCCUPATION_OPTIONS, candidate.inputs.lifestyle.occupation),
                  candidate.age ? `${candidate.age} yrs` : null,
                  budget,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Preferences not stated'}
              </ZText>
            </View>

            {candidate.isDemo ? (
              <View
                style={{
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                  borderRadius: radius.pill,
                  backgroundColor: colors.primary,
                  alignSelf: 'flex-start',
                }}
              >
                <ZText variant="caption" color={colors.onPrimary} style={{ fontSize: 10, lineHeight: 12 }}>
                  {DEMO_BADGE}
                </ZText>
              </View>
            ) : null}
            {/* Score badge */}
            <View
              accessibilityLabel={`Compatibility ${result.totalScore} percent, ${scoreLabel(result.totalScore)}`}
              style={{
                alignItems: 'center',
                gap: 2,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
                borderRadius: radius.md,
                backgroundColor: colors.surfaceElevated,
                borderWidth: 1,
                borderColor: colors.border,
                minWidth: 64,
              }}
            >
              <ZText variant="subheading" color={colors.primary}>
                {`${result.totalScore}%`}
              </ZText>
              <ZText variant="caption" faint style={{ fontSize: 10, lineHeight: 13, textAlign: 'center' }}>
                {scoreLabel(result.totalScore)}
              </ZText>
            </View>
          </View>

          {/* Score bar */}
          <View
            style={{
              height: 8,
              borderRadius: radius.pill,
              backgroundColor: colors.surfaceElevated,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${result.totalScore}%`,
                height: '100%',
                borderRadius: radius.pill,
                backgroundColor:
                  result.totalScore >= 65 ? colors.success : result.totalScore >= 50 ? colors.primary : colors.warning,
              }}
            />
          </View>

          {result.reasons.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {result.reasons.slice(0, 2).map((reason) => (
                <View
                  key={reason}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    backgroundColor: colors.successSurface,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Check size={12} color={colors.success} />
                  <ZText variant="caption" style={{ fontSize: 11, lineHeight: 14 }}>
                    {reason}
                  </ZText>
                </View>
              ))}
            </View>
          ) : null}

          {lowData ? (
            <ZText variant="caption" faint>
              Limited lifestyle answers so far — treat this score as indicative and ask each other the rest.
            </ZText>
          ) : null}

          {candidate.isDemo ? (
            <ZText variant="caption" muted>
              Sample profile · compatibility is calculated with ZONEST’s matching engine · connections are disabled.
            </ZText>
          ) : null}

          {/* Connection actions */}
          {!candidate.isDemo ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xs }}>
              {connectionState === 'none' ? (
                <Button
                  title="Connect"
                  onPress={onSendRequest}
                  loading={busy}
                  accessibilityLabel={`Send a connection request to ${firstName}`}
                  leadingIcon={<UserPlus size={17} color={colors.onPrimary} />}
                />
              ) : connectionState === 'sent' ? (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: spacing.sm }}>
                    <Clock3 size={16} color={colors.warning} />
                    <ZText variant="bodyMedium" color={colors.warning}>
                      Request sent
                    </ZText>
                  </View>
                  <Button title="Cancel" variant="ghost" onPress={onCancel} accessibilityLabel={`Cancel connection request to ${firstName}`} />
                </>
              ) : connectionState === 'received' ? (
                <>
                  <Button title="Accept" onPress={onAccept} loading={busy} accessibilityLabel={`Accept connection from ${firstName}`} />
                  <Button title="Decline" variant="secondary" onPress={onDecline} accessibilityLabel={`Decline connection from ${firstName}`} />
                </>
              ) : (
                <Button
                  title="Message"
                  variant="secondary"
                  onPress={onMessage}
                  accessibilityLabel={`Message ${firstName}`}
                  leadingIcon={<MessageCircle size={17} color={colors.primary} />}
                />
              )}
              <Pressable
                accessibilityLabel={`View ${firstName}'s full compatibility breakdown`}
                accessibilityRole="button"
                onPress={onView}
                hitSlop={8}
                style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.xs }}
              >
                <ZText variant="caption" color={colors.primary}>
                  Why this match?
                </ZText>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}
