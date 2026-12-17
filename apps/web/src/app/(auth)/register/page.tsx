import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/auth-card';
import { RegisterForm } from '@/components/auth/register-form';

export const metadata: Metadata = { title: 'Create your account' };

export default function RegisterPage() {
  return (
    <AuthCard
      title="Create your account"
      description="Minimal details only. No patient data is collected."
      topOffset={61}
      descriptionClassName="text-[13px]"
      footnote="Resqyn supports research only. It does not provide diagnosis or treatment advice."
    >
      <RegisterForm />
    </AuthCard>
  );
}
