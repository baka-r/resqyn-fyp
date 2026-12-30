import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { buttonVariants } from '@/components/ui/button';
import { Info } from '@/components/ui/icons';
import { cn } from '@/lib/cn';

export const metadata: Metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      photo="forgot"
      title="Forgot password?"
      description="Self-service password reset is not part of the first release."
    >
      <div className="mt-5 flex gap-3 rounded-md bg-info-bg p-4 text-info">
        <Info aria-hidden="true" className="size-5 shrink-0" />
        <p className="text-[13.5px] leading-5">
          Ask a Resqyn administrator to reset your password. You can change it afterwards on the
          Account page.
        </p>
      </div>
      <Link href="/sign-in" className={cn(buttonVariants({ size: 'lg' }), 'mt-5 w-full')}>
        Back to sign in
      </Link>
    </AuthShell>
  );
}
