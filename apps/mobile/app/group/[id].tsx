import { useLocalSearchParams } from 'expo-router';

import { GroupDetail } from '@/features/groups/GroupDetail';

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GroupDetail groupId={id ?? ''} />;
}
