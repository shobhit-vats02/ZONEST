import { useLocalSearchParams } from 'expo-router';

import { ChatScreen } from '@/features/roommates/ChatScreen';

export default function ChatScreenRoute() {
  const { connectionId } = useLocalSearchParams<{ connectionId: string }>();
  return <ChatScreen connectionId={connectionId ?? ''} />;
}
