import { router } from 'expo-router';

import { AuthFormShell } from '@/features/auth/AuthFormShell';
import { RegisterForm } from '@/features/auth/RegisterForm';

export default function RegisterScreen() {
  return (
    <AuthFormShell
      title="Create your account"
      subtitle="Find your home. Find your people. Start in a minute."
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
    >
      <RegisterForm />
    </AuthFormShell>
  );
}
