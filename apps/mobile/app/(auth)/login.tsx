import { router } from 'expo-router';

import { AuthFormShell } from '@/features/auth/AuthFormShell';
import { LoginForm } from '@/features/auth/LoginForm';

export default function LoginScreen() {
  return (
    <AuthFormShell
      title="Welcome back"
      subtitle="Sign in to your ZONEST account to continue."
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
    >
      <LoginForm />
    </AuthFormShell>
  );
}
