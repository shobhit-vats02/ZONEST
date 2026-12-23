// Documented, deterministic ranking for "Recommended" / "Relevance".
// This is transparent ordering logic (completeness, media, recency,
// budget fit, text match) — it is NOT an AI score, it is never shown
// to users as a quality percentage, and every input is real listing
// data. Same inputs always produce the same order.

export interface RankableProperty {
  id: string;
  title: string;
  description: string | null;
  locality: string | null;
  city: string;
  bedrooms: number | null;
  bathrooms: number | null;
  cover_image_url: string | null;
  image_count: number;
  monthly_known_total: number;
  published_at: string | null;
  updated_at: string;
}

export interface RankingContext {
  query?: string;
  maxTotal?: number | null;
  now?: Date;
}

function daysBetween(earlier: string | null, now: Date): number {
  if (!earlier) return Number.POSITIVE_INFINITY;
  const parsed = new Date(earlier).getTime();
  if (!Number.isFinite(parsed)) return Number.POSITIVE_INFINITY;
  return Math.max(0, (now.getTime() - parsed) / (24 * 60 * 60 * 1000));
}

export function scorePropertyForRanking(
  property: RankableProperty,
  context: RankingContext = {},
): number {
  const now = context.now ?? new Date();
  let score = 0;

  // Media completeness: a listing you can actually see ranks first.
  if (property.cover_image_url) score += 20;
  if (property.image_count >= 3) score += 10;

  // Description + configuration completeness.
  const descriptionLength = property.description?.trim().length ?? 0;
  if (descriptionLength >= 100) score += 15;
  else if (descriptionLength > 0) score += 7;
  if (property.locality) score += 10;
  if (property.bedrooms != null) score += 5;
  if (property.bathrooms != null) score += 5;

  // Recency of publication.
  const ageDays = daysBetween(property.published_at ?? property.updated_at, now);
  if (ageDays <= 7) score += 15;
  else if (ageDays <= 30) score += 10;
  else if (ageDays <= 90) score += 5;

  // Budget fit against the seeker's stated ceiling (known total cost).
  if (context.maxTotal != null) {
    if (Number(property.monthly_known_total) <= context.maxTotal) score += 15;
  }

  // Text relevance for search queries.
  const query = context.query?.trim().toLowerCase();
  if (query) {
    if (property.title.toLowerCase().includes(query)) score += 20;
    if (property.locality?.toLowerCase().includes(query)) score += 12;
    if (property.city.toLowerCase().includes(query)) score += 12;
  }

  return score;
}

export function rankProperties<T extends RankableProperty>(
  properties: T[],
  context: RankingContext = {},
): T[] {
  return [...properties]
    .map((property) => ({ property, score: scorePropertyForRanking(property, context) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const byPublished = String(b.property.published_at ?? '').localeCompare(
        String(a.property.published_at ?? ''),
      );
      if (byPublished !== 0) return byPublished;
      return a.property.id.localeCompare(b.property.id);
    })
    .map((entry) => entry.property);
}
