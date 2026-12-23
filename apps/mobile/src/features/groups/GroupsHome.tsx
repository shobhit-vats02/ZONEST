import { useRouter } from 'expo-router';
import { Check, Mail, Plus, ServerOff, Users, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { GroupCard } from '@/components/group/GroupCard';
import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import { useGroupActions } from './useGroupActions';
import { useMyGroupInvitations, useMyGroups } from './useGroupQueries';

/** Groups tab: invitations waiting for you, your groups, and starting a new one. */
export function GroupsHome() {
  const { colors } = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const actions = useGroupActions(userId);
  const groupsQuery = useMyGroups(userId);
  const invitationsQuery = useMyGroupInvitations(userId);
  const [groupName, setGroupName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const pendingInvitations = (invitationsQuery.data ?? []).filter((inv) => inv.status === 'pending');
  const groups = groupsQuery.data ?? [];

  const handleCreate = () => {
    const trimmed = groupName.trim();
    if (trimmed.length < 2) {
      setNameError('Give your group a name (at least 2 characters).');
      return;
    }
    setNameError(null);
    actions.createGroup(trimmed);
    setGroupName('');
  };

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <EmptyState
          icon={<ServerOff size={28} color={colors.primary} />}
          title="Backend not configured"
          message="Groups need the ZONEST backend. Add your Supabase project keys to .env (see docs/SETUP_SUPABASE.md), then restart the app."
        />
      </Screen>
    );
  }

  if (!userId) {
    return (
      <Screen>
        <EmptyState
          icon={<Users size={28} color={colors.primary} />}
          title="Sign in to see your groups"
          message="Group housing connects your roommate connections, shortlists, and visit plans."
          action={
            <Button title="Go to sign in" onPress={() => router.replace('/(auth)/login')} />
          }
        />
      </Screen>
    );
  }

  const loading = groupsQuery.isPending || invitationsQuery.isPending;
  const loadFailed = groupsQuery.isError || invitationsQuery.isError;

  return (
    <Screen>
      <View style={{ gap: spacing.lg, paddingBottom: spacing.xl }}>
        <View style={{ gap: spacing.xs }}>
          <ZText variant="heading">Groups</ZText>
          <ZText variant="bodyMedium" muted>
            House-hunt together: shared shortlists, votes, and visit plans with people you trust.
          </ZText>
        </View>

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
          <View style={{ gap: spacing.md }}>
            <Skeleton height={92} />
            <Skeleton height={92} />
            <Skeleton height={92} />
          </View>
        ) : loadFailed ? (
          <EmptyState
            icon={<ServerOff size={28} color={colors.error} />}
            title="Couldn’t load your groups"
            message="Check your connection and try again."
            action={
              <Button
                title="Retry"
                onPress={() => {
                  void groupsQuery.refetch();
                  void invitationsQuery.refetch();
                }}
              />
            }
          />
        ) : (
          <>
            {pendingInvitations.length > 0 ? (
              <View style={{ gap: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Mail size={18} color={colors.warning} />
                  <ZText variant="subheading">Invitations for you</ZText>
                </View>
                {pendingInvitations.map((invitation) => (
                  <Card key={invitation.id}>
                    <View style={{ gap: spacing.sm }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                        <Avatar
                          uri={invitation.inviterAvatarUrl}
                          name={invitation.inviterDisplayName}
                          size={44}
                        />
                        <View style={{ flex: 1, gap: spacing.xs }}>
                          <ZText variant="bodyMedium" numberOfLines={1}>
                            {invitation.groupName ?? 'A group'} invited you
                          </ZText>
                          <ZText variant="caption" muted numberOfLines={1}>
                            by {invitation.inviterDisplayName ?? 'a ZONEST member'}
                          </ZText>
                        </View>
                      </View>
                      <ZText variant="caption" muted>
                        Joining shares your lifestyle answers and budget basics with the group so
                        fit and shared-budget maths can run for everyone.
                      </ZText>
                      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                        <Button
                          title="Accept"
                          leadingIcon={<Check size={16} color={colors.onPrimary} />}
                          onPress={() => actions.respond(invitation, 'accepted')}
                          loading={actions.isBusy(invitation.id)}
                          disabled={actions.isBusy(invitation.id)}
                          style={{ flex: 1 }}
                          accessibilityLabel={`Accept invitation to ${invitation.groupName ?? 'group'}`}
                        />
                        <Button
                          title="Decline"
                          variant="secondary"
                          leadingIcon={<X size={16} color={colors.text} />}
                          onPress={() => actions.respond(invitation, 'declined')}
                          loading={actions.isBusy(invitation.id)}
                          disabled={actions.isBusy(invitation.id)}
                          style={{ flex: 1 }}
                          accessibilityLabel={`Decline invitation to ${invitation.groupName ?? 'group'}`}
                        />
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            ) : null}

            <View style={{ gap: spacing.md }}>
              <ZText variant="subheading">Your groups</ZText>
              {groups.length === 0 ? (
                <EmptyState
                  icon={<Users size={28} color={colors.primary} />}
                  title="No groups yet"
                  message="Start a group, then invite people you’re already connected with."
                />
              ) : (
                groups.map((group) => (
                  <GroupCard
                    key={group.id}
                    group={group}
                    onPress={() => router.push(`/group/${group.id}`)}
                  />
                ))
              )}
            </View>

            <Card>
              <View style={{ gap: spacing.md }}>
                <ZText variant="subheading">Start a group</ZText>
                <TextField
                  label="Group name"
                  value={groupName}
                  onChangeText={(text) => {
                    setGroupName(text);
                    if (nameError) setNameError(null);
                  }}
                  placeholder="e.g. Vadodara trio"
                  error={nameError ?? undefined}
                  accessibilityLabel="New group name"
                />
                <Button
                  title="Create group"
                  leadingIcon={<Plus size={18} color={colors.onPrimary} />}
                  onPress={handleCreate}
                  loading={actions.isBusy('create-group')}
                  disabled={actions.isBusy('create-group')}
                />
                <ZText variant="caption" muted>
                  Invites only work with accepted roommate connections from the Rooms tab — build
                  trust there first.
                </ZText>
              </View>
            </Card>
          </>
        )}
      </View>
    </Screen>
  );
}
