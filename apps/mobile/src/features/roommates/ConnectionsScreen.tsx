import { useRouter } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { Inbox, MessageCircle, ServerOff, Trash2, Users } from 'lucide-react-native';
import { FlatList, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import type { ConnectionWithUser } from './roommateTypes';
import { useConnections } from './useRoommateQueries';
import { useConnectionActions } from './useConnectionActions';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

function initials(name: string | null): string {
  return (name?.trim().slice(0, 1) || '?').toUpperCase();
}

function ConnectionRow({
  connection,
  mode,
  onOpen,
  onAccept,
  onRemove,
  busy,
}: {
  connection: ConnectionWithUser;
  mode: 'received' | 'sent' | 'connected';
  onOpen: () => void;
  onAccept: () => void;
  onRemove: () => void;
  busy: boolean;
}) {
  const { colors } = useTheme();
  const name = connection.otherDisplayName ?? 'ZONEST member';
  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
          {connection.otherAvatarUrl ? (
            <ExpoImage
              source={{ uri: connection.otherAvatarUrl }}
              style={{ width: 52, height: 52, borderRadius: radius.pill }}
              contentFit="cover"
              accessibilityLabel={`Profile photo of ${name}`}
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
                {initials(name)}
              </ZText>
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <ZText variant="bodyMedium" numberOfLines={1}>
              {name}
            </ZText>
            <ZText variant="caption" muted numberOfLines={1}>
              {connection.otherCity ?? 'City not stated'}
              {mode === 'sent' ? ' · waiting for them to accept' : ''}
              {mode === 'received' ? ' · wants to connect' : ''}
              {mode === 'connected' ? ' · connected — say hello' : ''}
            </ZText>
          </View>
          {connection.unreadCount > 0 ? (
            <View
              style={{
                minWidth: 24,
                height: 24,
                paddingHorizontal: 7,
                borderRadius: radius.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.error,
              }}
            >
              <ZText variant="caption" color={colors.onPrimary} style={{ fontSize: 12, lineHeight: 16 }}>
                {connection.unreadCount > 9 ? '9+' : connection.unreadCount}
              </ZText>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          <Button
            title="View profile"
            variant="ghost"
            onPress={onOpen}
            accessibilityLabel={`View ${name}'s roommate profile`}
          />
          {mode === 'received' ? (
            <>
              <Button title="Accept" onPress={onAccept} loading={busy} accessibilityLabel={`Accept connection from ${name}`} />
              <Button title="Decline" variant="secondary" onPress={onRemove} accessibilityLabel={`Decline connection from ${name}`} />
            </>
          ) : mode === 'sent' ? (
            <Button title="Cancel request" variant="secondary" onPress={onRemove} accessibilityLabel={`Cancel connection request to ${name}`} />
          ) : (
            <>
              <Button
                title="Message"
                leadingIcon={<MessageCircle size={17} color={colors.onPrimary} />}
                onPress={onOpen}
                accessibilityLabel={`Message ${name}`}
              />
              <Pressable
                accessibilityLabel={`Remove connection with ${name}`}
                accessibilityRole="button"
                hitSlop={8}
                onPress={onRemove}
                style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.xs }}
              >
                <Trash2 size={18} color={colors.error} />
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Card>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <ZText variant="subheading">{title}</ZText>
      {children}
    </View>
  );
}

export function ConnectionsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const connectionsQuery = useConnections(userId);
  const actions = useConnectionActions(userId);
  const connections = connectionsQuery.data ?? [];

  const received = connections.filter((c) => c.status === 'pending' && c.addresseeId === userId);
  const sent = connections.filter((c) => c.status === 'pending' && c.requesterId === userId);
  const connected = connections.filter((c) => c.status === 'accepted');

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/roommates'));
  const openProfile = (connection: ConnectionWithUser) => {
    if (connection.status === 'accepted') router.push(`/chat/${connection.id}`);
    else router.push(`/roommate/${connection.otherUserId}`);
  };

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="Connections" onBack={back} />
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
          <ScreenHeader title="Connections" onBack={back} />
        </View>
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<Users size={28} color={colors.primary} />}
            title="Sign in to see connections"
            message="Connection requests and chats live on your ZONEST account."
            action={<Button title="Sign in" onPress={() => router.push('/(auth)/login')} />}
          />
        </View>
      </Screen>
    );
  }

  if (connectionsQuery.isLoading) {
    return (
      <Screen scrollable={false}>
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <Skeleton height={150} radius={radius.lg} />
          <Skeleton height={150} radius={radius.lg} />
        </View>
      </Screen>
    );
  }

  const isEmpty = received.length === 0 && sent.length === 0 && connected.length === 0;

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader
          title="Connections"
          subtitle="Chat unlocks only after you both accept"
          onBack={back}
        />
      </View>

      <FlatList
        data={[]}
        keyExtractor={() => 'connections-root'}
        contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg }}
        ListHeaderComponent={
          <>
            {actions.error ? (
              <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
                {actions.error}
              </ZText>
            ) : null}

            {isEmpty ? (
              <EmptyState
                icon={<Inbox size={28} color={colors.primary} />}
                title="No connections yet"
                message="Browse people whose lifestyle fits yours and send a connection request. When they accept, you can message here — nobody can message you before that."
                action={<Button title="Find roommates" onPress={() => router.replace('/(tabs)/roommates')} />}
              />
            ) : null}

            {received.length > 0 ? (
              <Section title={`Requests received (${received.length})`}>
                {received.map((connection) => (
                  <ConnectionRow
                    key={connection.id}
                    connection={connection}
                    mode="received"
                    busy={actions.isBusy(connection.id)}
                    onOpen={() => openProfile(connection)}
                    onAccept={() => actions.accept(connection.id)}
                    onRemove={() => actions.remove(connection.id)}
                  />
                ))}
              </Section>
            ) : null}

            {sent.length > 0 ? (
              <Section title="Sent by you">
                {sent.map((connection) => (
                  <ConnectionRow
                    key={connection.id}
                    connection={connection}
                    mode="sent"
                    busy={actions.isBusy(connection.id)}
                    onOpen={() => openProfile(connection)}
                    onAccept={() => undefined}
                    onRemove={() => actions.remove(connection.id)}
                  />
                ))}
              </Section>
            ) : null}

            {connected.length > 0 ? (
              <Section title={`Connected (${connected.length})`}>
                {connected.map((connection) => (
                  <ConnectionRow
                    key={connection.id}
                    connection={connection}
                    mode="connected"
                    busy={actions.isBusy(connection.id)}
                    onOpen={() => router.push(`/chat/${connection.id}`)}
                    onAccept={() => undefined}
                    onRemove={() => actions.remove(connection.id)}
                  />
                ))}
              </Section>
            ) : null}
          </>
        }
      />
    </Screen>
  );
}
