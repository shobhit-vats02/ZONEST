import { useLocalSearchParams } from 'expo-router';

import { ListingWizard } from '@/features/properties/ListingWizard';

export default function EditListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ListingWizard propertyId={id ?? null} />;
}
