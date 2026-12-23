import * as ImagePicker from 'expo-image-picker';

export interface AvatarPickResult {
  uri: string | null;
  error: string | null;
}

/**
 * Picks a cropped square profile photo. Returns an error string for
 * permission denial (a normal, recoverable state) instead of throwing.
 * The returned URI is LOCAL until uploadAvatar() succeeds — callers must
 * never persist it as if it were already uploaded.
 */
export async function pickAvatarImage(): Promise<AvatarPickResult> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return {
      uri: null,
      error:
        permission.canAskAgain === false
          ? 'Photo access is turned off for ZONEST. Enable it in your device settings to add a photo.'
          : 'Photo access was not granted. You can continue without a photo.',
    };
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.85,
  });
  if (result.canceled) return { uri: null, error: null };

  const asset = result.assets[0];
  return { uri: asset?.uri ?? null, error: null };
}

export function isLocalFileUri(uri: string | null | undefined): uri is string {
  return typeof uri === 'string' && uri.length > 0 && !/^https?:\/\//.test(uri);
}
