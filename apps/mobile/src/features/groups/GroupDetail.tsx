import { useRouter } from 'expo-router';
import {
  CalendarClock,
  Heart,
  LogOut,
  Plus,
  ServerOff,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { GroupCompatibilityCard } from '@/components/group/GroupCompatibilityCard';
import { VerifiedBadge } from '@/components/trust/VerifiedBadge';
import { ShortlistVoteCard } from '@/components/group/ShortlistVoteCard';
import { VisitProposalCard } from '@/components/group/VisitProposalCard';
import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/Button';
import { Card, Chip } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { isSupabaseConfigured } from '@/constants/config';
import { DEMO_MODE_ENABLED, getDemoGroup, isDemoGroupId } from '@/demo/demoData';
import { useAuthStore } from '@/features/auth/authStore';
import { formatMonthlyCost } from '@/features/properties/costBreakdown';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import {
  computeSharedBudget,
  evaluateGroupCompatibility,
  evaluatePropertyBudgetFit,
} from './groupCompatibility';
import { useGroupActions } from './useGroupActions';
import {
  useGroup,
  useGroupInvitations,
  useGroupMembers,
  useGroupShortlist,
  useGroupVisitProposals,
  useGroupVotes,
  useInviteCandidates,
  useMySavedProperties,
} from './useGroupQueries';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function toDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function toTimeString(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:00`;
}

/**
 * One group: whole-group fit + shared budget, members and invites,
 * the shared shortlist with votes, and coordinated visit proposals.
 */
export function GroupDetail({ groupId }: { groupId: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const actions = useGroupActions(userId);

  const groupQuery = useGroup(groupId);
  const membersQuery = useGroupMembers(groupId);
  const invitationsQuery = useGroupInvitations(groupId);
  const candidatesQuery = useInviteCandidates(userId);
  const shortlistQuery = useGroupShortlist(groupId);
  const votesQuery = useGroupVotes(groupId, userId);
  const proposalsQuery = useGroupVisitProposals(groupId, userId);
  const savedQuery = useMySavedProperties(userId);

  const group = groupQuery.data ?? null;
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const myRole = members.find((member) => member.userId === userId)?.role ?? 'member';
  const isAdmin = myRole === 'admin';
  const memberNameById = useMemo(
    () =>
      new Map(members.map((member) => [member.userId, member.displayName ?? 'ZONEST member'])),
    [members],
  );

  const compatibility = useMemo(
    () =>
      evaluateGroupCompatibility(
        members.map((member) => ({ userId: member.userId, inputs: member.inputs })),
      ),
    [members],
  );
  const sharedBudget = useMemo(
    () =>
      computeSharedBudget(
        members.map((member) => ({
          userId: member.userId,
          budgetMaxMonthly: member.inputs.budgetMaxMonthly,
        })),
      ),
    [members],
  );

  const shortlist = shortlistQuery.data ?? [];
  const votes = votesQuery.data ?? {};
  const proposals = proposalsQuery.data ?? [];
  const invitations = invitationsQuery.data ?? [];
  const pendingInvitations = invitations.filter((inv) => inv.status === 'pending');
  const candidates = useMemo(() => {
    const memberIds = new Set(members.map((member) => member.userId));
    const pendingIds = new Set(
      pendingInvitations.filter((inv) => inv.inviterId === userId).map((inv) => inv.inviteeId),
    );
    return (candidatesQuery.data ?? []).map((candidate) => ({
      ...candidate,
      isMember: memberIds.has(candidate.userId),
      alreadyInvited: pendingIds.has(candidate.userId),
    }));
  }, [candidatesQuery.data, members, pendingInvitations, userId]);

  const savedToAdd = useMemo(() => {
    const shortlistedIds = new Set(
      (shortlistQuery.data ?? []).map((entry) => entry.entry.propertyId),
    );
    return (savedQuery.data ?? []).filter((property) => !shortlistedIds.has(property.id));
  }, [savedQuery.data, shortlistQuery.data]);

  // Propose-visit form state.
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [visitDate, setVisitDate] = useState<Date | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);
  const [visitNote, setVisitNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const shortlistedWithProperty = shortlist.filter((entry) => entry.property != null);
  const effectivePropertyId =
    selectedPropertyId ??
    shortlistedWithProperty[0]?.entry.propertyId ??
    null;

  const handlePropose = () => {
    if (!effectivePropertyId) {
      setFormError('Add a home to the shortlist first, then propose a visit for it.');
      return;
    }
    if (!visitDate || !startTime || !endTime) {
      setFormError('Pick a date and both a start and end time.');
      return;
    }
    if (endTime.getTime() <= startTime.getTime()) {
      setFormError('The end time needs to be after the start time.');
      return;
    }
    if (visitNote.trim().length > 500) {
      setFormError('Keep the note under 500 characters.');
      return;
    }
    setFormError(null);
    actions.proposeVisit({
      groupId,
      propertyId: effectivePropertyId,
      requestedDate: toDateString(visitDate),
      startTime: toTimeString(startTime),
      endTime: toTimeString(endTime),
      note: visitNote.trim() === '' ? null : visitNote.trim(),
    });
    setVisitNote('');
  };

  const confirmLeave = () => {
    Alert.alert('Leave this group?', 'You’ll lose access to the shortlist, votes, and visit plans.', [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => {
          actions.leave(groupId);
          router.back();
        },
      },
    ]);
  };

  const confirmSetRole = (
    targetUserId: string,
    targetName: string,
    role: 'admin' | 'member',
  ) => {
    Alert.alert(
      role === 'admin' ? `Make ${targetName} an admin?` : `Remove ${targetName} as admin?`,
      role === 'admin'
        ? 'Admins can remove members and manage roles. They can’t see anything beyond the group.'
        : 'They’ll become a regular member. The group keeps its other admins and access stays intact.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: role === 'admin' ? 'Make admin' : 'Remove admin',
          style: role === 'admin' ? 'default' : 'destructive',
          onPress: () => actions.setMemberRole(groupId, targetUserId, role),
        },
      ],
    );
  };

  const confirmRemove = (targetUserId: string, targetName: string) => {
    Alert.alert(`Remove ${targetName}?`, 'They’ll leave the group and lose access to its plans.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => actions.removeMember(groupId, targetUserId),
      },
    ]);
  };

  if (!isSupabaseConfigured && !(DEMO_MODE_ENABLED && isDemoGroupId(groupId))) {
    return (
      <Screen>
        <EmptyState
          icon={<ServerOff size={28} color={colors.primary} />}
          title="Backend not configured"
          message="Groups need the ZONEST backend. Add your Supabase project keys to .env (see docs/SETUP_SUPABASE.md), then restart the app."
          action={<Button title="Back" variant="secondary" onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  if (groupQuery.isPending) {
    return (
      <Screen>
        <View style={{ gap: spacing.md }}>
          <Skeleton height={40} width="60%" />
          <Skeleton height={160} />
          <Skeleton height={160} />
        </View>
      </Screen>
    );
  }

  if (groupQuery.isError || !group) {
    return (
      <Screen>
        <EmptyState
          icon={<Users size={28} color={colors.error} />}
          title="Group not found"
          message="This group may have been deleted, or you may no longer be a member."
          action={<Button title="Back to groups" onPress={() => router.replace('/(tabs)/groups')} />}
        />
      </Screen>
    );
  }

  const demoGroup = getDemoGroup(groupId);
  if (demoGroup) {
    return (
      <Screen>
        <View style={{ gap: spacing.lg, paddingBottom: spacing.xl }}>
          <ScreenHeader
            title={demoGroup.group.name}
            subtitle={`${members.length} sample members · ${demoGroup.status}`}
            onBack={() => router.back()}
          />

          <Card>
            <View style={{ gap: spacing.sm }}>
              <ZText variant="caption" color={colors.primary}>DEMO GROUP · READ ONLY</ZText>
              <ZText variant="body">{demoGroup.description}</ZText>
              <ZText variant="caption" muted>
                Fictional profiles and group plans for demonstration only. No invitations, messages, visits or transactions can be sent to sample members.
              </ZText>
            </View>
          </Card>

          {members.length > 0 ? (
            <GroupCompatibilityCard members={members} result={compatibility} shared={sharedBudget} />
          ) : null}

          <Card>
            <View style={{ gap: spacing.sm }}>
              <ZText variant="subheading">Housing plan</ZText>
              <ZText variant="bodyMedium">Move-in: {demoGroup.moveInPeriod}</ZText>
              <ZText variant="bodyMedium">
                Budget: {sharedBudget.totalBudget != null
                  ? `${formatMonthlyCost(sharedBudget.totalBudget)} total · ${formatMonthlyCost(sharedBudget.perPersonBudget ?? 0)} per person`
                  : 'Not enough member budget information'}
              </ZText>
              <ZText variant="caption" muted>
                Preferred areas: {demoGroup.preferredLocations.join(' · ')}
              </ZText>
              {demoGroup.requirements.map((requirement) => (
                <ZText key={requirement} variant="caption" muted>• {requirement}</ZText>
              ))}
            </View>
          </Card>

          <Card>
            <View style={{ gap: spacing.md }}>
              <ZText variant="subheading">Sample members</ZText>
              {members.map((member) => (
                <View key={member.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <Avatar uri={member.avatarUrl} name={member.displayName} size={44} />
                  <View style={{ flex: 1 }}>
                    <ZText variant="bodyMedium">
                      {member.displayName ?? 'Sample member'}{member.age ? ` · ${member.age}` : ''}
                    </ZText>
                    <ZText variant="caption" muted>
                      {member.inputs.lifestyle.occupation === 'student' ? 'Student' : 'Working professional'}
                      {member.city ? ` · ${member.city}` : ''}
                    </ZText>
                  </View>
                  <ZText variant="caption" color={colors.primary}>
                    {member.role === 'admin' ? 'Coordinator' : 'Member'}
                  </ZText>
                </View>
              ))}
              <Button
                title="Explore sample homes"
                variant="secondary"
                onPress={() => router.push('/discover')}
              />
            </View>
          </Card>
        </View>
      </Screen>
    );
  }

  const loadingExtras =
    membersQuery.isPending || shortlistQuery.isPending || proposalsQuery.isPending;

  return (
    <Screen>
      <View style={{ gap: spacing.lg, paddingBottom: spacing.xl }}>
        <ScreenHeader
          title={group.name}
          subtitle={`${members.length} member${members.length === 1 ? '' : 's'}${isAdmin ? ' · you’re admin' : ''}`}
          onBack={() => router.back()}
        />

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

        {!membersQuery.isPending && members.length > 0 ? (
          <GroupCompatibilityCard members={members} result={compatibility} shared={sharedBudget} />
        ) : null}

        <Card>
          <View style={{ gap: spacing.md }}>
            <ZText variant="subheading">Members</ZText>
            {membersQuery.isPending ? (
              <Skeleton height={56} />
            ) : members.length === 0 ? (
              <ZText variant="caption" muted>
                No members loaded yet.
              </ZText>
            ) : (
              members.map((member) => {
                const isMe = member.userId === userId;
                const canRemove = isAdmin && !isMe;
                return (
                  <View
                    key={member.userId}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
                  >
                    <Avatar uri={member.avatarUrl} name={member.displayName} size={44} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <ZText variant="bodyMedium" numberOfLines={1}>
                        {member.displayName ?? 'ZONEST member'}
                        {isMe ? ' (you)' : ''}
                      </ZText>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                        {member.role === 'admin' ? (
                          <ShieldCheck size={12} color={colors.success} />
                        ) : null}
                        <ZText variant="caption" muted numberOfLines={1}>
                          {member.role === 'admin' ? 'Admin' : 'Member'}
                          {member.city ? ` · ${member.city}` : ''}
                        </ZText>
                      </View>
                      <VerifiedBadge verified={member.idVerified} />
                    </View>
                    {isAdmin && !isMe ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                        <Button
                          title={member.role === 'admin' ? 'Remove admin' : 'Make admin'}
                          variant="ghost"
                          leadingIcon={<ShieldCheck size={14} color={colors.primary} />}
                          onPress={() =>
                            confirmSetRole(
                              member.userId,
                              member.displayName ?? 'this member',
                              member.role === 'admin' ? 'member' : 'admin',
                            )
                          }
                          loading={actions.isBusy(`${member.userId}:role`)}
                          disabled={actions.isBusy(`${member.userId}:role`) || actions.isBusy(member.userId)}
                          accessibilityLabel={
                            member.role === 'admin'
                              ? `Remove admin rights from ${member.displayName ?? 'member'}`
                              : `Make ${member.displayName ?? 'member'} an admin`
                          }
                        />
                        {canRemove ? (
                          <Button
                            title={actions.isBusy(member.userId) ? 'Removing…' : 'Remove'}
                            variant="ghost"
                            leadingIcon={<Trash2 size={14} color={colors.error} />}
                            onPress={() =>
                              confirmRemove(member.userId, member.displayName ?? 'this member')
                            }
                            loading={actions.isBusy(member.userId)}
                            disabled={actions.isBusy(member.userId)}
                            accessibilityLabel={`Remove ${member.displayName ?? 'member'} from the group`}
                          />
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
            <ZText variant="caption" muted>
              Group-mates can see each other’s lifestyle answers and budget basics — that’s what
              powers the fit score and shared budget above.
            </ZText>
            <Button
              title="Leave group"
              variant="danger"
              leadingIcon={<LogOut size={16} color={colors.onPrimary} />}
              onPress={confirmLeave}
              loading={actions.isBusy(groupId)}
              disabled={actions.isBusy(groupId)}
              accessibilityLabel="Leave this group"
            />
          </View>
        </Card>

        <Card>
          <View style={{ gap: spacing.md }}>
            <ZText variant="subheading">Invite your connections</ZText>
            <ZText variant="caption" muted>
              Invites only work with people you’re connected with in the Rooms tab (accepted
              connections). They join only after accepting your invitation.
            </ZText>
            {candidatesQuery.isPending ? (
              <Skeleton height={52} />
            ) : candidates.length === 0 ? (
              <EmptyState
                icon={<UserPlus size={24} color={colors.primary} />}
                title="No connections yet"
                message="Connect with someone in Rooms first, then invite them here."
                action={
                  <Button
                    title="Browse Rooms"
                    variant="secondary"
                    onPress={() => router.push('/roommates')}
                  />
                }
              />
            ) : (
              candidates.map((candidate) => (
                <View
                  key={candidate.userId}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
                >
                  <Avatar uri={candidate.avatarUrl} name={candidate.displayName} size={44} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <ZText variant="bodyMedium" numberOfLines={1}>
                      {candidate.displayName ?? 'ZONEST member'}
                    </ZText>
                    {candidate.city ? (
                      <ZText variant="caption" muted numberOfLines={1}>
                        {candidate.city}
                      </ZText>
                    ) : null}
                  </View>
                  {candidate.isMember ? (
                    <ZText variant="caption" color={colors.success}>
                      Member
                    </ZText>
                  ) : candidate.alreadyInvited ? (
                    <ZText variant="caption" muted>
                      Invited
                    </ZText>
                  ) : (
                    <Button
                      title="Invite"
                      leadingIcon={<UserPlus size={14} color={colors.onPrimary} />}
                      onPress={() => actions.invite(groupId, candidate.userId)}
                      loading={actions.isBusy(candidate.userId)}
                      disabled={actions.isBusy(candidate.userId)}
                      accessibilityLabel={`Invite ${candidate.displayName ?? 'member'} to the group`}
                    />
                  )}
                </View>
              ))
            )}

            {pendingInvitations.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <ZText variant="label">Pending invitations</ZText>
                {pendingInvitations.map((invitation) => (
                  <View
                    key={invitation.id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
                  >
                    <Avatar
                      uri={invitation.inviteeAvatarUrl}
                      name={invitation.inviteeDisplayName}
                      size={40}
                    />
                    <ZText variant="bodyMedium" style={{ flex: 1 }} numberOfLines={1}>
                      {invitation.inviteeDisplayName ?? 'ZONEST member'}
                    </ZText>
                    {invitation.inviterId === userId ? (
                      <Button
                        title="Cancel"
                        variant="ghost"
                        leadingIcon={<X size={14} color={colors.error} />}
                        onPress={() => actions.cancelInvitation(invitation.id)}
                        loading={actions.isBusy(invitation.id)}
                        disabled={actions.isBusy(invitation.id)}
                        accessibilityLabel="Cancel this invitation"
                      />
                    ) : (
                      <ZText variant="caption" muted>
                        Waiting
                      </ZText>
                    )}
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </Card>

        <View style={{ gap: spacing.md }}>
          <ZText variant="subheading">Shared shortlist</ZText>
          {loadingExtras ? (
            <Skeleton height={180} />
          ) : shortlist.length === 0 ? (
            <EmptyState
              icon={<Heart size={28} color={colors.primary} />}
              title="Nothing shortlisted yet"
              message="Save homes in Discover, then add them here so the group can vote together."
            />
          ) : (
            shortlist.map(({ entry, property }) =>
              property == null ? (
                <Card key={entry.propertyId}>
                  <View style={{ gap: spacing.sm }}>
                    <ZText variant="bodyMedium">A home that’s no longer available</ZText>
                    <Button
                      title="Remove from shortlist"
                      variant="secondary"
                      leadingIcon={<Trash2 size={14} color={colors.error} />}
                      onPress={() => actions.removeFromShortlist(groupId, entry.propertyId)}
                      loading={actions.isBusy(entry.propertyId)}
                      disabled={actions.isBusy(entry.propertyId)}
                    />
                  </View>
                </Card>
              ) : (
                <ShortlistVoteCard
                  key={entry.propertyId}
                  property={property}
                  tally={votes[entry.propertyId] ?? { approve: 0, pass: 0, totalVotes: 0, myVote: null }}
                  fit={evaluatePropertyBudgetFit(property.monthly_known_total, sharedBudget)}
                  sharedBudgetKnown={sharedBudget.totalBudget != null}
                  voteBusy={actions.isBusy(`vote:${entry.propertyId}`)}
                  onPress={() => router.push(`/property/${property.id}`)}
                  onVote={(vote) => actions.vote(groupId, entry.propertyId, vote)}
                  onRemove={() => actions.removeFromShortlist(groupId, entry.propertyId)}
                  removeBusy={actions.isBusy(entry.propertyId)}
                />
              ),
            )
          )}

          {savedToAdd.length > 0 ? (
            <Card>
              <View style={{ gap: spacing.md }}>
                <ZText variant="label">Add from your saved homes</ZText>
                {savedToAdd.map((property) => (
                  <View
                    key={property.id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`View ${property.title}`}
                      onPress={() => router.push(`/property/${property.id}`)}
                      style={{ flex: 1 }}
                    >
                      <ZText variant="bodyMedium" numberOfLines={1}>
                        {property.title}
                      </ZText>
                      <ZText variant="caption" muted numberOfLines={1}>
                        {[property.locality, property.city].filter(Boolean).join(', ')} ·{' '}
                        {formatMonthlyCost(property.monthly_known_total)}
                      </ZText>
                    </Pressable>
                    <Button
                      title="Add"
                      variant="secondary"
                      leadingIcon={<Plus size={14} color={colors.primary} />}
                      onPress={() => actions.addToShortlist(groupId, property.id)}
                      loading={actions.isBusy(property.id)}
                      disabled={actions.isBusy(property.id)}
                      accessibilityLabel={`Add ${property.title} to the group shortlist`}
                    />
                  </View>
                ))}
              </View>
            </Card>
          ) : null}
        </View>

        <View style={{ gap: spacing.md }}>
          <ZText variant="subheading">Visit plans</ZText>
          {loadingExtras ? (
            <Skeleton height={140} />
          ) : proposals.length === 0 ? (
            <EmptyState
              icon={<CalendarClock size={28} color={colors.primary} />}
              title="No visit proposals yet"
              message="Propose a time for a shortlisted home and see who can make it."
            />
          ) : (
            proposals.map((proposal) => (
              <VisitProposalCard
                key={proposal.id}
                proposal={proposal}
                memberNameById={memberNameById}
                canCancel={proposal.proposedBy === userId || isAdmin}
                busy={actions.isBusy(proposal.id)}
                onRespond={(response) => actions.respondProposal(proposal.id, response)}
                onCancel={() => actions.cancelProposal(proposal.id)}
              />
            ))
          )}

          <Card>
            <View style={{ gap: spacing.md }}>
              <ZText variant="subheading">Propose a visit</ZText>
              {shortlistedWithProperty.length === 0 ? (
                <ZText variant="caption" muted>
                  Shortlist a home first — proposals are tied to a shortlisted property. (The
                  actual viewing is then booked with the owner from the property page.)
                </ZText>
              ) : (
                <>
                  <View style={{ gap: spacing.sm }}>
                    <ZText variant="label">Home</ZText>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                      {shortlistedWithProperty.map(({ entry, property }) => (
                        <Chip
                          key={entry.propertyId}
                          label={property?.title ?? 'A home'}
                          selected={effectivePropertyId === entry.propertyId}
                          onPress={() => setSelectedPropertyId(entry.propertyId)}
                        />
                      ))}
                    </View>
                  </View>
                  <DateTimeField
                    label="Date"
                    mode="date"
                    value={visitDate}
                    onChange={setVisitDate}
                    minimumDate={new Date()}
                    accessibilityLabel="Visit date"
                  />
                  <DateTimeField
                    label="Starts"
                    mode="time"
                    value={startTime}
                    onChange={setStartTime}
                    accessibilityLabel="Visit start time"
                  />
                  <DateTimeField
                    label="Ends"
                    mode="time"
                    value={endTime}
                    onChange={setEndTime}
                    accessibilityLabel="Visit end time"
                  />
                  <TextField
                    label="Note (optional)"
                    value={visitNote}
                    onChangeText={setVisitNote}
                    placeholder="e.g. Metro-side gate, meet at 5"
                    maxLength={500}
                    accessibilityLabel="Visit proposal note"
                  />
                  {formError ? (
                    <ZText variant="caption" color={colors.error}>
                      {formError}
                    </ZText>
                  ) : null}
                  <Button
                    title="Propose this visit"
                    leadingIcon={<CalendarClock size={16} color={colors.onPrimary} />}
                    onPress={handlePropose}
                    loading={actions.isBusy('propose-visit')}
                    disabled={actions.isBusy('propose-visit')}
                  />
                </>
              )}
            </View>
          </Card>
        </View>
      </View>
    </Screen>
  );
}
