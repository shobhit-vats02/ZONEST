import {
  Bell,
  CalendarClock,
  Check,
  Mail,
  MessageCircle,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { ZText } from '@/components/ui/ZText';
import {
  notificationCopy,
  timeAgo,
  type AppNotification,
} from '@/features/notifications/notificationCopy';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

function iconForType(type: string, color: string): ReactNode {
  const size = 18;
  switch (type) {
    case 'connection_request':
      return <UserPlus size={size} color={color} />;
    case 'connection_accepted':
      return <Check size={size} color={color} />;
    case 'new_message':
      return <MessageCircle size={size} color={color} />;
    case 'group_invitation':
    case 'group_invitation_accepted':
      return <Users size={size} color={color} />;
    case 'group_invitation_declined':
      return <X size={size} color={color} />;
    case 'visit_response':
    case 'new_visit':
    case 'visit_update':
      return <CalendarClock size={size} color={color} />;
    case 'new_enquiry':
    case 'enquiry_update':
      return <Mail size={size} color={color} />;
    default:
      return <Bell size={size} color={color} />;
  }
}

interface NotificationRowProps {
  notification: AppNotification;
  onPress: () => void;
}

/** One inbox row: type icon, copy (from the pure mapping), time, unread dot. */
export function NotificationRow({ notification, onPress }: NotificationRowProps) {
  const { colors } = useTheme();
  const copy = notificationCopy(notification);
  const when = timeAgo(notification.createdAt);

  return (
    <Pressable
      accessibilityLabel={`${copy.title}. ${copy.body}${notification.isRead ? '' : ' Unread.'}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
    >
      <Card>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: radius.pill,
              backgroundColor: notification.isRead ? colors.surfaceElevated : colors.successSurface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {iconForType(notification.type, notification.isRead ? colors.textMuted : colors.primary)}
          </View>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <ZText
                variant="label"
                style={{ flex: 1 }}
                numberOfLines={1}
                color={notification.isRead ? colors.textMuted : colors.text}
              >
                {copy.title}
              </ZText>
              {when ? (
                <ZText variant="caption" faint>
                  {when}
                </ZText>
              ) : null}
            </View>
            <ZText variant="caption" muted numberOfLines={2}>
              {copy.body}
            </ZText>
          </View>
          {!notification.isRead ? (
            <View
              importantForAccessibility="no-hide-descendants"
              style={{
                width: 10,
                height: 10,
                borderRadius: radius.pill,
                backgroundColor: colors.primary,
                marginTop: spacing.xs,
              }}
            />
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}
