import { API_BASE_URL, isApiConfigured } from '@/constants/config';

export interface RankedPropertyResult {
  id: string;
  title: string;
  score: number;
  reasons: string[];
}

export async function rankPropertiesWithApi(input: {
  userBudget?: number;
  preferredCity?: string;
  preferredLocality?: string;
  properties: {
    id: string;
    title: string;
    locality?: string | null;
    city: string;
    monthly_known_total: number;
    image_count: number;
  }[];
}): Promise<RankedPropertyResult[]> {
  if (!isApiConfigured) return [];

  const response = await fetch(`${API_BASE_URL}/api/v1/properties/rank`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user_budget: input.userBudget ?? null,
      preferred_city: input.preferredCity ?? null,
      preferred_locality: input.preferredLocality ?? null,
      properties: input.properties.map((property) => ({
        id: property.id,
        title: property.title,
        locality: property.locality ?? null,
        city: property.city,
        monthly_known_total: property.monthly_known_total,
        image_count: property.image_count,
      })),
    }),
  });

  if (!response.ok) throw new Error(`Intelligence API returned ${response.status}`);
  const body = await response.json() as { items: RankedPropertyResult[] };
  return body.items;
}
