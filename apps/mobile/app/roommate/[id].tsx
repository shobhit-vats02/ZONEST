import { useLocalSearchParams } from 'expo-router';

import { CandidateProfile } from '@/features/roommates/CandidateProfile';

export default function CandidateProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CandidateProfile userId={id ?? ''} />;
}
