import { router } from 'expo-router';

import { AuthFormShell } from '@/features/auth/AuthFormShell';
import { ForgotPasswordForm } from '@/features/auth/ForgotPasswordForm';

export default function ForgotPasswordScreen() {
  return (
    <AuthFormShell
      title="Reset password"
      subtitle="We will email you a secure reset link."
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
    >
      <ForgotPasswordForm />
    </AuthFormShell>
  );
}
