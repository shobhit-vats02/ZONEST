import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { getDemoGroup } from '@/demo/demoGroups';
import type {
  GroupInvitation,
  GroupMember,
  GroupSummary,
  GroupVisitProposal,
  GroupVote,
  HousingGroup,
  InvitationStatus,
  ProposalResponse,
  ProposalWithResponses,
  ShortlistEntry,
  VoteTally,
} from '@/features/groups/groupTypes';
import type { PropertyWithMedia } from '@/features/properties/propertyTypes';
import type { CompatibilityInputs, LifestyleAnswers } from '@/features/roommates/roommateTypes';

import { fetchPropertyById } from './propertyService';
import { emptyLifestyleAnswers, fetchConnections } from './roommateService';
import { getSupabaseClient } from './supabase';

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(BACKEND_NOT_CONFIGURED_MESSAGE);
  return supabase;
}

/** User-facing copy for group failures — never raw DB errors. */
export function readableGroupError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('group_invitations_pending_idx') || message.includes('duplicate key')) {
    return 'That person already has a pending invitation to this group.';
  }
  if (message.includes('violates row-level security') || message.includes('permission denied')) {
    return 'That action isn’t available — invitations need an accepted roommate connection first.';
  }
  if (message.includes('last_admin')) {
    return 'This group needs at least one admin — promote another member first.';
  }
  if (message.includes(BACKEND_NOT_CONFIGURED_MESSAGE)) return BACKEND_NOT_CONFIGURED_MESSAGE;
  return fallback;
}

// --- Row shapes -------------------------------------------------------------------

interface GroupRow {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface MemberRow {
  group_id: string;
  user_id: string;
  role: 'admin' | 'member';
  joined_at: string;
}

interface InvitationRow {
  id: string;
  group_id: string;
  inviter_id: string;
  invitee_id: string;
  status: InvitationStatus;
  created_at: string;
  responded_at: string | null;
}

interface ShortlistRow {
  group_id: string;
  property_id: string;
  added_by: string;
  created_at: string;
}

interface VoteRow {
  group_id: string;
  property_id: string;
  user_id: string;
  vote: GroupVote;
}

interface ProposalRow {
  id: string;
  group_id: string;
  property_id: string;
  proposed_by: string;
  requested_date: string;
  start_time: string;
  end_time: string;
  note: string | null;
  status: 'proposed' | 'cancelled';
  created_at: string;
}

interface ResponseRow {
  proposal_id: string;
  user_id: string;
  response: ProposalResponse;
}

interface ProfileBasicsRow {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  city: string | null;
  id_verified: boolean | null;
}

interface PrefsRow {
  user_id: string;
  preferred_city: string | null;
  budget_min_monthly: number | string | null;
  budget_max_monthly: number | string | null;
}

interface LifestyleRow {
  user_id: string;
  sleep_schedule: string | null;
  wake_bucket: string | null;
  cleanliness: number | null;
  study_work_style: string | null;
  food_habit: string | null;
  cooking_frequency: string | null;
  smoking: string | null;
  drinking: string | null;
  guests_frequency: string | null;
  social_style: string | null;
  noise_tolerance: number | null;
  sharing_comfort: string | null;
  has_pets: boolean | null;
  pet_allergy: boolean | null;
  occupation: string | null;
}

function groupFromRow(row: GroupRow): HousingGroup {
  return {
    id: row.id,
    name: row.name,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function invitationFromRow(row: InvitationRow): GroupInvitation {
  return {
    id: row.id,
    groupId: row.group_id,
    inviterId: row.inviter_id,
    inviteeId: row.invitee_id,
    status: row.status,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
  };
}

function answersFromRow(row: LifestyleRow): LifestyleAnswers {
  return {
    sleepSchedule: row.sleep_schedule,
    wakeBucket: row.wake_bucket,
    cleanliness: row.cleanliness,
    studyWorkStyle: row.study_work_style,
    foodHabit: row.food_habit,
    cookingFrequency: row.cooking_frequency,
    smoking: row.smoking,
    drinking: row.drinking,
    guestsFrequency: row.guests_frequency,
    socialStyle: row.social_style,
    noiseTolerance: row.noise_tolerance,
    sharingComfort: row.sharing_comfort,
    hasPets: row.has_pets,
    petAllergy: row.pet_allergy,
    occupation: row.occupation,
  };
}

function numOrNull(value: number | string | null): number | null {
  if (value == null) return null;
  const parsed = typeof value === 'string' ? Number(value) : value;
  return Number.isFinite(parsed) ? parsed : null;
}

async function fetchBasics(ids: string[]) {
  const supabase = requireClient();
  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    return { profiles: new Map<string, ProfileBasicsRow>(), prefs: new Map<string, PrefsRow>() };
  }
  const [{ data: profileData, error: profileError }, { data: prefData, error: prefError }] =
    await Promise.all([
      supabase.from('profiles').select('id, full_name, avatar_url, city, id_verified').in('id', unique),
      supabase
        .from('user_preferences')
        .select('user_id, preferred_city, budget_min_monthly, budget_max_monthly')
        .in('user_id', unique),
    ]);
  if (profileError) throw new Error(profileError.message);
  if (prefError) throw new Error(prefError.message);
  const profiles = new Map<string, ProfileBasicsRow>();
  for (const row of (profileData ?? []) as unknown as ProfileBasicsRow[]) profiles.set(row.id, row);
  const prefs = new Map<string, PrefsRow>();
  for (const row of (prefData ?? []) as unknown as PrefsRow[]) prefs.set(row.user_id, row);
  return { profiles, prefs };
}

// --- Groups -----------------------------------------------------------------------

export async function createHousingGroup(userId: string, name: string): Promise<HousingGroup> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('housing_groups')
    .insert({ name, created_by: userId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  const group = groupFromRow(data as unknown as GroupRow);
  // Creator bootstrap: the members INSERT policy allows the group
  // creator to add themselves as admin immediately after creation.
  const { error: memberError } = await supabase
    .from('group_members')
    .insert({ group_id: group.id, user_id: userId, role: 'admin' });
  if (memberError) throw new Error(memberError.message);
  return group;
}

export async function fetchMyGroups(userId: string): Promise<GroupSummary[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data: memberData, error: memberError } = await supabase
    .from('group_members')
    .select('*')
    .eq('user_id', userId);
  if (memberError) throw new Error(memberError.message);
  const memberships = (memberData ?? []) as unknown as MemberRow[];
  if (memberships.length === 0) return [];
  const groupIds = memberships.map((row) => row.group_id);

  const [{ data: groupData, error: groupError }, { data: allMembers, error: countError }, { data: pending, error: pendingError }] =
    await Promise.all([
      supabase.from('housing_groups').select('*').in('id', groupIds),
      supabase.from('group_members').select('group_id').in('group_id', groupIds),
      supabase
        .from('group_invitations')
        .select('group_id')
        .eq('invitee_id', userId)
        .eq('status', 'pending'),
    ]);
  if (groupError) throw new Error(groupError.message);
  if (countError) throw new Error(countError.message);
  if (pendingError) throw new Error(pendingError.message);

  const counts = new Map<string, number>();
  for (const row of (allMembers ?? []) as unknown as { group_id: string }[]) {
    counts.set(row.group_id, (counts.get(row.group_id) ?? 0) + 1);
  }
  const pendingCounts = new Map<string, number>();
  for (const row of (pending ?? []) as unknown as { group_id: string }[]) {
    pendingCounts.set(row.group_id, (pendingCounts.get(row.group_id) ?? 0) + 1);
  }
  const roleByGroup = new Map(memberships.map((row) => [row.group_id, row.role]));

  return ((groupData ?? []) as unknown as GroupRow[])
    .map((row) => ({
      ...groupFromRow(row),
      memberCount: counts.get(row.id) ?? 0,
      myRole: roleByGroup.get(row.id) ?? 'member',
      pendingInvitationsForMe: pendingCounts.get(row.id) ?? 0,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchGroupById(groupId: string): Promise<HousingGroup | null> {
  const demo = getDemoGroup(groupId);
  if (demo) return demo.group;
  if (!isSupabaseConfigured) return null;
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('housing_groups')
    .select('*')
    .eq('id', groupId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? groupFromRow(data as unknown as GroupRow) : null;
}

export async function fetchGroupMembers(groupId: string): Promise<GroupMember[]> {
  const demo = getDemoGroup(groupId);
  if (demo) return demo.members;
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('group_members')
    .select('*')
    .eq('group_id', groupId)
    .order('joined_at', { ascending: true });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as MemberRow[];
  if (rows.length === 0) return [];
  const userIds = rows.map((row) => row.user_id);

  const [{ profiles, prefs }, { data: lifestyleData, error: lifestyleError }] = await Promise.all([
    fetchBasics(userIds),
    supabase.from('lifestyle_profiles').select('*').in('user_id', userIds),
  ]);
  if (lifestyleError) throw new Error(lifestyleError.message);
  const lifestyleByUser = new Map<string, LifestyleRow>();
  for (const row of (lifestyleData ?? []) as unknown as LifestyleRow[]) lifestyleByUser.set(row.user_id, row);

  return rows.map((row) => {
    const profile = profiles.get(row.user_id);
    const pref = prefs.get(row.user_id);
    const lifestyleRow = lifestyleByUser.get(row.user_id);
    const inputs: CompatibilityInputs = {
      lifestyle: lifestyleRow ? answersFromRow(lifestyleRow) : emptyLifestyleAnswers(),
      budgetMinMonthly: numOrNull(pref?.budget_min_monthly ?? null),
      budgetMaxMonthly: numOrNull(pref?.budget_max_monthly ?? null),
      preferredCity: pref?.preferred_city ?? profile?.city ?? null,
    };
    return {
      groupId: row.group_id,
      userId: row.user_id,
      role: row.role,
      joinedAt: row.joined_at,
      displayName: profile?.full_name ?? null,
      avatarUrl: profile?.avatar_url ?? null,
      city: profile?.city ?? pref?.preferred_city ?? null,
      idVerified: profile?.id_verified ?? false,
      inputs,
    };
  });
}

export async function leaveGroup(groupId: string, userId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function removeGroupMember(groupId: string, userId: string): Promise<void> {
  // Same delete; the admin-only RLS policy decides authorisation.
  await leaveGroup(groupId, userId);
}

/** Promotes/demotes a member. Admin-only by RLS; the last-admin guard
 * trigger (Phase 5) refuses demoting the final admin. */
export async function setGroupMemberRole(
  groupId: string,
  userId: string,
  role: 'admin' | 'member',
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('group_members')
    .update({ role })
    .eq('group_id', groupId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

// --- Invitations ------------------------------------------------------------------

export interface EnrichedInvitation extends GroupInvitation {
  groupName: string | null;
  inviterDisplayName: string | null;
  inviterAvatarUrl: string | null;
  inviteeDisplayName: string | null;
  inviteeAvatarUrl: string | null;
}

export async function fetchMyGroupInvitations(userId: string): Promise<EnrichedInvitation[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('group_invitations')
    .select('*')
    .eq('invitee_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  const rows = ((data ?? []) as unknown as InvitationRow[]).map(invitationFromRow);
  if (rows.length === 0) return [];
  const [{ data: groupData }, { profiles }] = await Promise.all([
    supabase.from('housing_groups').select('id, name').in('id', rows.map((row) => row.groupId)),
    fetchBasics(rows.map((row) => row.inviterId)),
  ]);
  const groupNames = new Map<string, string>();
  for (const row of (groupData ?? []) as unknown as { id: string; name: string }[]) {
    groupNames.set(row.id, row.name);
  }
  return rows.map((row) => ({
    ...row,
    groupName: groupNames.get(row.groupId) ?? null,
    inviterDisplayName: profiles.get(row.inviterId)?.full_name ?? null,
    inviterAvatarUrl: profiles.get(row.inviterId)?.avatar_url ?? null,
    inviteeDisplayName: null,
    inviteeAvatarUrl: null,
  }));
}

export async function fetchGroupInvitations(groupId: string): Promise<EnrichedInvitation[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('group_invitations')
    .select('*')
    .eq('group_id', groupId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  const rows = ((data ?? []) as unknown as InvitationRow[]).map(invitationFromRow);
  if (rows.length === 0) return [];
  const { profiles } = await fetchBasics(rows.flatMap((row) => [row.inviterId, row.inviteeId]));
  return rows.map((row) => ({
    ...row,
    groupName: null,
    inviterDisplayName: profiles.get(row.inviterId)?.full_name ?? null,
    inviterAvatarUrl: profiles.get(row.inviterId)?.avatar_url ?? null,
    inviteeDisplayName: profiles.get(row.inviteeId)?.full_name ?? null,
    inviteeAvatarUrl: profiles.get(row.inviteeId)?.avatar_url ?? null,
  }));
}

export async function sendGroupInvitation(
  groupId: string,
  inviterId: string,
  inviteeId: string,
): Promise<GroupInvitation> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('group_invitations')
    .insert({ group_id: groupId, inviter_id: inviterId, invitee_id: inviteeId, status: 'pending' })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return invitationFromRow(data as unknown as InvitationRow);
}

export async function cancelGroupInvitation(invitationId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('group_invitations').delete().eq('id', invitationId);
  if (error) throw new Error(error.message);
}

/**
 * Invitee responds. Accepting ALSO joins the group — the members
 * INSERT policy only allows it once the invitation reads 'accepted',
 * so the update must land first.
 */
export async function respondToGroupInvitation(
  invitation: GroupInvitation,
  status: 'accepted' | 'declined',
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('group_invitations')
    .update({ status, responded_at: new Date().toISOString() })
    .eq('id', invitation.id)
    .eq('invitee_id', invitation.inviteeId);
  if (error) throw new Error(error.message);
  if (status === 'accepted') {
    const { error: memberError } = await supabase.from('group_members').insert({
      group_id: invitation.groupId,
      user_id: invitation.inviteeId,
      role: 'member',
    });
    if (memberError) throw new Error(memberError.message);
  }
}

export interface InviteCandidate {
  userId: string;
  displayName: string | null;
  avatarUrl: string | null;
  city: string | null;
}

/**
 * People the current user may invite: accepted roommate connections
 * only (mirrors the DB invitation policy). Reuses the Phase 3 fetch.
 */
export async function fetchInviteCandidates(userId: string): Promise<InviteCandidate[]> {
  if (!isSupabaseConfigured) return [];
  const connections = await fetchConnections(userId);
  return connections
    .filter((connection) => connection.status === 'accepted')
    .map((connection) => ({
      userId: connection.otherUserId,
      displayName: connection.otherDisplayName,
      avatarUrl: connection.otherAvatarUrl,
      city: connection.otherCity,
    }));
}

// --- Shared shortlist + voting ----------------------------------------------------

export interface ShortlistWithProperty {
  entry: ShortlistEntry;
  property: PropertyWithMedia | null;
}

export async function fetchGroupShortlist(groupId: string): Promise<ShortlistWithProperty[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('group_shortlist')
    .select('*')
    .eq('group_id', groupId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  const entries = ((data ?? []) as unknown as ShortlistRow[]).map(
    (row): ShortlistEntry => ({
      groupId: row.group_id,
      propertyId: row.property_id,
      addedBy: row.added_by,
      createdAt: row.created_at,
    }),
  );
  const properties = await Promise.all(entries.map((entry) => fetchPropertyById(entry.propertyId)));
  return entries.map((entry, index) => ({ entry, property: properties[index] ?? null }));
}

export async function addToGroupShortlist(
  groupId: string,
  userId: string,
  propertyId: string,
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('group_shortlist')
    .insert({ group_id: groupId, property_id: propertyId, added_by: userId });
  if (error) throw new Error(error.message);
}

export async function removeFromGroupShortlist(groupId: string, propertyId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('group_shortlist')
    .delete()
    .eq('group_id', groupId)
    .eq('property_id', propertyId);
  if (error) throw new Error(error.message);
}

export async function fetchGroupVotes(
  groupId: string,
  myUserId: string,
): Promise<Record<string, VoteTally>> {
  if (!isSupabaseConfigured) return {};
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('group_votes')
    .select('property_id, user_id, vote')
    .eq('group_id', groupId);
  if (error) throw new Error(error.message);
  const tallies: Record<string, VoteTally> = {};
  for (const row of (data ?? []) as unknown as VoteRow[]) {
    const tally = tallies[row.property_id] ?? { approve: 0, pass: 0, totalVotes: 0, myVote: null };
    if (row.vote === 'approve') tally.approve += 1;
    else tally.pass += 1;
    tally.totalVotes += 1;
    if (row.user_id === myUserId) tally.myVote = row.vote;
    tallies[row.property_id] = tally;
  }
  return tallies;
}

export async function castGroupVote(
  groupId: string,
  propertyId: string,
  userId: string,
  vote: GroupVote,
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('group_votes').upsert(
    { group_id: groupId, property_id: propertyId, user_id: userId, vote },
    { onConflict: 'group_id,property_id,user_id' },
  );
  if (error) throw new Error(error.message);
}

// --- Group visit proposals --------------------------------------------------------

export async function fetchGroupVisitProposals(
  groupId: string,
  myUserId: string,
): Promise<ProposalWithResponses[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('group_visit_proposals')
    .select('*')
    .eq('group_id', groupId)
    .order('requested_date', { ascending: true });
  if (error) throw new Error(error.message);
  const proposals = ((data ?? []) as unknown as ProposalRow[]).map(
    (row): GroupVisitProposal => ({
      id: row.id,
      groupId: row.group_id,
      propertyId: row.property_id,
      proposedBy: row.proposed_by,
      requestedDate: row.requested_date,
      startTime: row.start_time,
      endTime: row.end_time,
      note: row.note,
      status: row.status,
      createdAt: row.created_at,
    }),
  );
  if (proposals.length === 0) return [];

  const { data: responseData, error: responseError } = await supabase
    .from('group_visit_responses')
    .select('*')
    .in('proposal_id', proposals.map((proposal) => proposal.id));
  if (responseError) throw new Error(responseError.message);
  const responsesByProposal = new Map<string, { userId: string; response: ProposalResponse }[]>();
  for (const row of (responseData ?? []) as unknown as ResponseRow[]) {
    const list = responsesByProposal.get(row.proposal_id) ?? [];
    list.push({ userId: row.user_id, response: row.response });
    responsesByProposal.set(row.proposal_id, list);
  }

  // Best-effort property titles (bounded by the group's proposal count).
  const uniquePropertyIds = [...new Set(proposals.map((proposal) => proposal.propertyId))];
  const properties = await Promise.all(uniquePropertyIds.map((id) => fetchPropertyById(id)));
  const titlesById = new Map<string, string>();
  uniquePropertyIds.forEach((id, index) => {
    const title = properties[index]?.title;
    if (title) titlesById.set(id, title);
  });

  return proposals.map((proposal) => {
    const responses = responsesByProposal.get(proposal.id) ?? [];
    return {
      ...proposal,
      responses,
      goingCount: responses.filter((r) => r.response === 'going').length,
      cantGoCount: responses.filter((r) => r.response === 'cant_go').length,
      myResponse: responses.find((r) => r.userId === myUserId)?.response ?? null,
    propertyTitle: titlesById.get(proposal.propertyId) ?? null,
    };
  });
}

export async function createGroupVisitProposal(input: {
  groupId: string;
  propertyId: string;
  proposedBy: string;
  requestedDate: string;
  startTime: string;
  endTime: string;
  note: string | null;
}): Promise<GroupVisitProposal> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('group_visit_proposals')
    .insert({
      group_id: input.groupId,
      property_id: input.propertyId,
      proposed_by: input.proposedBy,
      requested_date: input.requestedDate,
      start_time: input.startTime,
      end_time: input.endTime,
      note: input.note,
      status: 'proposed',
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  const row = data as unknown as ProposalRow;
  return {
    id: row.id,
    groupId: row.group_id,
    propertyId: row.property_id,
    proposedBy: row.proposed_by,
    requestedDate: row.requested_date,
    startTime: row.start_time,
    endTime: row.end_time,
    note: row.note,
    status: row.status,
    createdAt: row.created_at,
  };
}

export async function cancelGroupVisitProposal(proposalId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('group_visit_proposals')
    .update({ status: 'cancelled' })
    .eq('id', proposalId);
  if (error) throw new Error(error.message);
}

export async function respondToGroupVisitProposal(
  proposalId: string,
  userId: string,
  response: ProposalResponse,
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('group_visit_responses').upsert(
    { proposal_id: proposalId, user_id: userId, response },
    { onConflict: 'proposal_id,user_id' },
  );
  if (error) throw new Error(error.message);
}
