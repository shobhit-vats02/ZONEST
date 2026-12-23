import * as SecureStore from 'expo-secure-store';

/**
 * Chunked SecureStore adapter.
 *
 * Why this exists: Expo SecureStore stores at most ~2,048 bytes per key,
 * while a Supabase session (access + refresh tokens + user object)
 * routinely exceeds that. Storing it directly would silently truncate
 * and break session restore. This adapter splits a value across chunk
 * keys (`<key>.<index>`) and records the chunk count in a meta key
 * written last, so a partially-written value is never read as complete.
 * Tokens therefore live only in the device keychain/keystore — never in
 * AsyncStorage or plain preferences.
 */
const CHUNK_SIZE = 1500;
const PREFIX = 'zonest.chunked.v1.';

const metaKey = (key: string) => `${PREFIX}${key}.meta`;
const chunkKey = (key: string, index: number) => `${PREFIX}${key}.${index}`;

async function readChunkCount(key: string): Promise<number> {
  const raw = await SecureStore.getItemAsync(metaKey(key));
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

async function deleteChunks(key: string, count: number): Promise<void> {
  await Promise.all(
    Array.from({ length: count }, (_, i) =>
      SecureStore.deleteItemAsync(chunkKey(key, i)).catch(() => undefined),
    ),
  );
}

export const largeSecureStore = {
  async getItem(key: string): Promise<string | null> {
    const count = await readChunkCount(key);
    if (count === 0) {
      // Fall back to a direct value (e.g. written before chunking existed).
      return SecureStore.getItemAsync(key);
    }
    const parts: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const part = await SecureStore.getItemAsync(chunkKey(key, i));
      if (part === null) return null; // incomplete write/corruption: treat as signed out
      parts.push(part);
    }
    return parts.join('');
  },

  async setItem(key: string, value: string): Promise<void> {
    const previousCount = await readChunkCount(key);
    if (previousCount > 0) await deleteChunks(key, previousCount);
    await SecureStore.deleteItemAsync(key).catch(() => undefined);

    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += CHUNK_SIZE) {
      chunks.push(value.slice(i, i + CHUNK_SIZE));
    }
    if (chunks.length === 0) chunks.push('');

    for (let i = 0; i < chunks.length; i += 1) {
      await SecureStore.setItemAsync(chunkKey(key, i), chunks[i] ?? '');
    }
    // Meta last: readers key completeness off this count.
    await SecureStore.setItemAsync(metaKey(key), String(chunks.length));
  },

  async removeItem(key: string): Promise<void> {
    const count = await readChunkCount(key);
    if (count > 0) await deleteChunks(key, count);
    await SecureStore.deleteItemAsync(metaKey(key)).catch(() => undefined);
    await SecureStore.deleteItemAsync(key).catch(() => undefined);
  },
};

/** Generic helpers for small sensitive values (same chunking guarantees). */
export const secureStorage = {
  get: (key: string) => largeSecureStore.getItem(key),
  set: (key: string, value: string) => largeSecureStore.setItem(key, value),
  remove: (key: string) => largeSecureStore.removeItem(key),
};
