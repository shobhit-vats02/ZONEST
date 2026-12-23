import { AuthFormShell } from '@/features/auth/AuthFormShell';
import { ResetPasswordForm } from '@/features/auth/ResetPasswordForm';

export default function ResetPasswordScreen() {
  return (
    <AuthFormShell
      title="Set a new password"
      subtitle="Almost done — pick a strong new password."
    >
      <ResetPasswordForm />
    </AuthFormShell>
  );
}
