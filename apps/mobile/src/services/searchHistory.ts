import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'zonest.recent-searches.v1';
const MAX_RECENT_SEARCHES = 5;

export async function getRecentSearches(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

/** Most-recent-first, de-duplicated, capped. Returns the new list. */
export async function addRecentSearch(term: string): Promise<string[]> {
  const trimmed = term.trim();
  if (trimmed === '') return getRecentSearches();
  const existing = await getRecentSearches();
  const next = [trimmed, ...existing.filter((item) => item.toLowerCase() !== trimmed.toLowerCase())]
    .slice(0, MAX_RECENT_SEARCHES);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => undefined);
  return next;
}

export async function clearRecentSearches(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
}
