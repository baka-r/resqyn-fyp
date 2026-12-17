import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard } from '@/components/auth/auth-card';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot password?"
      description="Self-service password reset is not part of the first release."
      topOffset={121}
      footnote="Resqyn supports research only. It does not provide diagnosis or treatment advice."
    >
      <p className="mt-4 text-[13px] leading-5 text-ink">
        Ask a Resqyn administrator to reset your password. You can change it yourself from Account
        settings once you are signed in.
      </p>
      <Link href="/sign-in" className={cn(buttonVariants({ size: 'lg' }), 'mt-5 w-full')}>
        Back to sign in
      </Link>
    </AuthCard>
  );
}
