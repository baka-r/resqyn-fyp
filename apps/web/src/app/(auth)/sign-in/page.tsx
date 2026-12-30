import type { Metadata } from 'next';
import { AuthShell } from '@/components/auth/auth-shell';
import { SignInForm } from '@/components/auth/sign-in-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; registered?: string }>;
}) {
  const { next, registered } = await searchParams;
  return (
    <AuthShell
      photo="signin"
      title="Sign in"
      description="Search the evidence and keep your own notes."
      bandHeadline
    >
      <SignInForm next={next} registered={registered === '1'} />
    </AuthShell>
  );
}
