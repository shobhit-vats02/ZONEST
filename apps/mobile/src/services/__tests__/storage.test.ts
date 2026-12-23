/// <reference types="jest" />
import { largeSecureStore } from '../storage';

// The expo-secure-store mock (src/test/setup.ts) is an in-memory map with
// the real 2,048-byte-per-value behaviour, so chunking is genuinely
// exercised: every chunk written must fit the per-value limit.

describe('largeSecureStore (chunked SecureStore)', () => {
  it('round-trips small values', async () => {
    await largeSecureStore.setItem('test.small', 'hello');
    await expect(largeSecureStore.getItem('test.small')).resolves.toBe('hello');
  });

  it('round-trips a value far larger than one SecureStore slot', async () => {
    const big = JSON.stringify({ token: 't'.repeat(6000), user: { id: 'u-1' } });
    await largeSecureStore.setItem('test.big', big);
    await expect(largeSecureStore.getItem('test.big')).resolves.toBe(big);
  });

  it('overwriting a long value with a short one does not resurrect stale chunks', async () => {
    await largeSecureStore.setItem('test.overwrite', 'x'.repeat(5000));
    await largeSecureStore.setItem('test.overwrite', 'short');
    await expect(largeSecureStore.getItem('test.overwrite')).resolves.toBe('short');
  });

  it('overwriting a short value with a long one reads back fully', async () => {
    await largeSecureStore.setItem('test.grow', 'tiny');
    const big = 'y'.repeat(4500);
    await largeSecureStore.setItem('test.grow', big);
    await expect(largeSecureStore.getItem('test.grow')).resolves.toBe(big);
  });

  it('removeItem clears the value and missing keys read as null', async () => {
    await largeSecureStore.setItem('test.remove', 'gone-soon');
    await largeSecureStore.removeItem('test.remove');
    await expect(largeSecureStore.getItem('test.remove')).resolves.toBeNull();
    await expect(largeSecureStore.getItem('test.never-set')).resolves.toBeNull();
  });
});
