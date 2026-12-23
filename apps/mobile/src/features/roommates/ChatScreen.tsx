import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { MoreHorizontal, SendHorizontal, ServerOff, ShieldCheck } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/shared/IconButton';
import { UserReportSheet } from '@/components/trust/UserReportSheet';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import type { RoommateMessage } from './roommateTypes';
import { useChatMessages, useConnections } from './useRoommateQueries';
import {
  markMessagesRead,
  readableRoommateError,
  sendMessage,
  subscribeToMessages,
} from '@/services/roommateService';
import { blockUser, readableTrustError } from '@/services/trustService';
import { fontFamily, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

const ICEBREAKERS = [
  'Hi! Saw we match on sleep & cleanliness — are you looking near campus?',
  'Hi! Your study rhythm looks similar to mine. What are you studying?',
  'Hi! I’m looking for a roommate from next month — want to chat about homes?',
];

function timeLabel(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(date, today)) return 'Today';
  if (sameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

type ChatRow =
  | { type: 'day'; id: string; label: string }
  | { type: 'message'; id: string; message: RoommateMessage; mine: boolean };

export function ChatScreen({ connectionId }: { connectionId: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatRow>>(null);

  const messagesQuery = useChatMessages(connectionId);
  const connectionsQuery = useConnections(userId);
  const connection = (connectionsQuery.data ?? []).find((row) => row.id === connectionId) ?? null;
  const otherName = connection?.otherDisplayName ?? 'Your roommate match';

  const [reportOpen, setReportOpen] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);
  const blockMutation = useMutation({
    mutationFn: () => blockUser(userId as string, connection?.otherUserId as string),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['roommate-connections', userId] });
      void queryClient.invalidateQueries({ queryKey: ['my-blocks', userId] });
      void queryClient.invalidateQueries({ queryKey: ['my-blocked-ids', userId] });
      router.replace('/connections');
    },
    onError: (err) =>
      setBlockError(readableTrustError(err, 'Couldn’t block that person. Please try again.')),
  });

  const firstName = otherName.split(' ')[0] ?? otherName;
  const openSafetyMenu = () => {
    Alert.alert(otherName, 'Chats stay inside ZONEST. Report or block if someone crosses a line.', [
      { text: `Report ${firstName}`, onPress: () => setReportOpen(true) },
      {
        text: `Block ${firstName}`,
        style: 'destructive',
        onPress: () => {
          Alert.alert(
            `Block ${firstName}?`,
            'They’ll be removed from your connections and can’t message, connect, or invite you again. They won’t be notified.',
            [
              { text: 'Keep chat', style: 'cancel' },
              {
                text: 'Block',
                style: 'destructive',
                onPress: () => {
                  setBlockError(null);
                  blockMutation.mutate();
                },
              },
            ],
          );
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const messages = useMemo(() => messagesQuery.data ?? [], [messagesQuery.data]);

  // Realtime: new inserts invalidate the thread query (dedupe-safe).
  useEffect(() => {
    if (!connectionId || !isSupabaseConfigured) return;
    const unsubscribe = subscribeToMessages(connectionId, () => {
      void queryClient.invalidateQueries({ queryKey: ['roommate-messages', connectionId] });
      void queryClient.invalidateQueries({ queryKey: ['roommate-connections', userId] });
    });
    return unsubscribe;
  }, [connectionId, queryClient, userId]);

  // Mark incoming messages read when the thread is open.
  useEffect(() => {
    if (!connectionId || !userId || !isSupabaseConfigured) return;
    markMessagesRead(connectionId, userId)
      .then(() => queryClient.invalidateQueries({ queryKey: ['roommate-connections', userId] }))
      .catch(() => undefined);
  }, [connectionId, userId, messages.length, queryClient]);

  const sendMutation = useMutation({
    mutationFn: (body: string) =>
      sendMessage({ connectionId, senderId: userId as string, body }),
    onSuccess: () => {
      setDraft('');
      setSendError(null);
      void queryClient.invalidateQueries({ queryKey: ['roommate-messages', connectionId] });
    },
    onError: (err) => setSendError(readableRoommateError(err, 'Couldn’t send that message.')),
  });

  const rows = useMemo<ChatRow[]>(() => {
    const out: ChatRow[] = [];
    let lastDay = '';
    for (const message of messages) {
      const label = dayLabel(message.createdAt);
      if (label !== lastDay) {
        out.push({ type: 'day', id: `day-${label}`, label });
        lastDay = label;
      }
      out.push({ type: 'message', id: message.id, message, mine: message.senderId === userId });
    }
    return out;
  }, [messages, userId]);

  useEffect(() => {
    if (rows.length > 0) {
      // Let the list lay out first, then jump to the newest message.
      const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [rows.length]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/connections'));

  const submit = () => {
    const body = draft.trim();
    if (!body || !userId) return;
    sendMutation.mutate(body);
  };

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="Chat" onBack={back} />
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

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader
          title={otherName}
          subtitle="Connected — chat stays inside ZONEST"
          onBack={back}
          right={
            connection && connection.otherUserId !== userId ? (
              <IconButton
                accessibilityLabel={`Report or block ${otherName}`}
                onPress={openSafetyMenu}
                icon={<MoreHorizontal size={20} color={colors.text} />}
              />
            ) : undefined
          }
        />
        {blockError ? (
          <ZText variant="caption" color={colors.error} style={{ marginTop: spacing.xs }}>
            {blockError}
          </ZText>
        ) : null}
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.xs,
          marginHorizontal: spacing.md,
          marginBottom: spacing.sm,
          paddingHorizontal: spacing.sm,
          paddingVertical: 6,
          borderRadius: radius.pill,
          backgroundColor: colors.successSurface,
          borderWidth: 1,
          borderColor: colors.border,
          alignSelf: 'flex-start',
        }}
      >
        <ShieldCheck size={14} color={colors.success} />
        <ZText variant="caption" style={{ fontSize: 11, lineHeight: 14 }}>
          You both accepted this connection. Share phone/address only when you’re ready.
        </ZText>
      </View>

      {messagesQuery.isLoading ? (
        <View style={{ padding: spacing.md, gap: spacing.md, flex: 1 }}>
          <Skeleton height={56} width="60%" radius={radius.lg} />
          <Skeleton height={56} width="45%" radius={radius.lg} />
          <Skeleton height={56} width="55%" radius={radius.lg} />
        </View>
      ) : messagesQuery.isError ? (
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<ServerOff size={28} color={colors.error} />}
            title="Couldn’t load this conversation"
            message="Check your connection and try again."
            action={<Button title="Try again" onPress={() => void messagesQuery.refetch()} />}
          />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: 6 }}
          ListEmptyComponent={
            <View style={{ gap: spacing.md, alignItems: 'stretch' }}>
              <ZText variant="body" muted align="center">
                You’re connected. Say hello — no pressure, no shared numbers until you choose.
              </ZText>
              {ICEBREAKERS.map((line) => (
                <Pressable
                  key={line}
                  accessibilityLabel={`Use icebreaker: ${line}`}
                  accessibilityRole="button"
                  onPress={() => setDraft(line)}
                  style={({ pressed }) => ({
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    backgroundColor: colors.surfaceElevated,
                    borderWidth: 1,
                    borderColor: colors.border,
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <ZText variant="bodyMedium">{line}</ZText>
                </Pressable>
              ))}
            </View>
          }
          renderItem={({ item }) => {
            if (item.type === 'day') {
              return (
                <View style={{ alignItems: 'center', paddingVertical: spacing.xs }}>
                  <View
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 3,
                      borderRadius: radius.pill,
                      backgroundColor: colors.surfaceElevated,
                    }}
                  >
                    <ZText variant="caption" faint style={{ fontSize: 11, lineHeight: 14 }}>
                      {item.label}
                    </ZText>
                  </View>
                </View>
              );
            }
            const { message, mine } = item;
            return (
              <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                <View
                  style={{
                    maxWidth: '82%',
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                    borderRadius: radius.lg,
                    borderBottomLeftRadius: mine ? radius.lg : 4,
                    borderBottomRightRadius: mine ? 4 : radius.lg,
                    backgroundColor: mine ? colors.primary : colors.surfaceElevated,
                    borderWidth: mine ? 0 : 1,
                    borderColor: colors.border,
                  }}
                >
                  <ZText
                    variant="body"
                    color={mine ? colors.onPrimary : colors.text}
                    accessibilityLabel={`${mine ? 'You' : otherName} said: ${message.body}`}
                  >
                    {message.body}
                  </ZText>
                </View>
                <ZText variant="caption" faint style={{ fontSize: 11, lineHeight: 15, marginTop: 2 }}>
                  {mine && message.readAt ? `Read · ${timeLabel(message.createdAt)}` : timeLabel(message.createdAt)}
                </ZText>
              </View>
            );
          }}
        />
      )}

      {sendError ? (
        <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive" style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.xs }}>
          {sendError}
        </ZText>
      ) : null}

      {/* Composer */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          paddingTop: spacing.sm,
          paddingBottom: spacing.lg,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a message…"
          placeholderTextColor={colors.textFaint}
          multiline
          maxLength={2000}
          accessibilityLabel="Message to your roommate match"
          style={{
            flex: 1,
            maxHeight: 120,
            minHeight: 52,
            fontFamily: fontFamily.body,
            fontSize: 16,
            lineHeight: 23,
            color: colors.text,
            backgroundColor: colors.surfaceElevated,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
          }}
          onSubmitEditing={submit}
          returnKeyType="send"
          blurOnSubmit={false}
        />
        <Pressable
          accessibilityLabel="Send message"
          accessibilityRole="button"
          accessibilityState={{ disabled: !draft.trim() || sendMutation.isPending }}
          disabled={!draft.trim() || sendMutation.isPending}
          onPress={submit}
          style={({ pressed }) => ({
            width: 52,
            height: 52,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.primary,
            opacity: pressed || !draft.trim() ? 0.55 : 1,
          })}
        >
          <SendHorizontal size={22} color={colors.onPrimary} />
        </Pressable>
      </View>
      {connection ? (
        <UserReportSheet
          visible={reportOpen}
          reportedUserId={connection.otherUserId}
          reportedName={otherName}
          connectionId={connectionId}
          userId={userId}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </Screen>
  );
}
