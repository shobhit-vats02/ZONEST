import { useLocalSearchParams } from 'expo-router';

import { PropertyDetail } from '@/features/properties/PropertyDetail';

export default function PropertyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PropertyDetail id={id ?? ''} />;
}
