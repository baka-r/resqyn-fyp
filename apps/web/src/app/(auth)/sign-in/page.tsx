import type { Metadata } from 'next';
import { AuthCard } from '@/components/auth/auth-card';
import { SignInForm } from '@/components/auth/sign-in-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; registered?: string }>;
}) {
  const { next, registered } = await searchParams;
  return (
    <AuthCard
      title="Sign in"
      description="Search connected biomedical evidence and keep your own notes."
      topOffset={121}
      footnote="Resqyn supports research only. It does not provide diagnosis or treatment advice."
    >
      <SignInForm next={next} registered={registered === '1'} />
    </AuthCard>
  );
}
