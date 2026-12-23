import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button } from '@/components/ui/Button';

import { useAuthStore } from '../auth/authStore';

/** Sign-out with destructive-action confirmation (spec §19). */
export function SignOutButton() {
  const signOut = useAuthStore((state) => state.signOut);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const performSignOut = async () => {
    setIsSigningOut(true);
    const result = await signOut();
    setIsSigningOut(false);
    if (result.error) {
      Alert.alert('Could not sign out', result.error);
      return;
    }
    router.replace('/');
  };

  return (
    <Button
      title="Sign out"
      variant="danger"
      loading={isSigningOut}
      accessibilityLabel="Sign out"
      onPress={() => {
        Alert.alert('Sign out of ZONEST?', 'You can sign back in any time.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign out', style: 'destructive', onPress: performSignOut },
        ]);
      }}
    />
  );
}
