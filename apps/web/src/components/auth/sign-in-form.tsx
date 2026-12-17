'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { loginSchema } from '@resqyn/shared';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { issuesByField, request, RequestError } from '@/lib/client-api';

/** Only same-site paths are accepted as a post-sign-in destination (no open redirect). */
export function safeNext(next: string | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')
    ? next
    : '/discover';
}

export function SignInForm({
  next,
  registered,
}: {
  next?: string | undefined;
  registered?: boolean;
}) {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({
      email: data.get('email'),
      password: data.get('password'),
    });
    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
        ),
      );
      setFormError(null);
      return;
    }
    setErrors({});
    setFormError(null);
    setBusy(true);
    try {
      await request('/api/auth/login', { method: 'POST', body: parsed.data });
      router.replace(safeNext(next));
      router.refresh();
    } catch (error) {
      setBusy(false);
      const fields = issuesByField(error);
      if (Object.keys(fields).length > 0) setErrors(fields);
      else
        setFormError(
          error instanceof RequestError ? error.message : 'Something went wrong. Try again.',
        );
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col">
      {registered ? (
        <p
          role="status"
          className="mb-4 rounded-[10px] bg-success-bg px-3 py-2 text-[13px] leading-5 text-success"
        >
          Account created. Sign in to continue.
        </p>
      ) : null}
      <Field id="email" label="Email" error={errors['email']}>
        {(aria) => (
          <Input
            {...aria}
            name="email"
            type="email"
            autoComplete="email"
            placeholder="name@university.edu"
          />
        )}
      </Field>
      <Field id="password" label="Password" error={errors['password']} className="mt-5">
        {(aria) => (
          <Input
            {...aria}
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
          />
        )}
      </Field>
      <div className="mt-[19px] flex items-center justify-between text-[13px] leading-5">
        <Link href="/forgot-password" className="text-brand hover:underline">
          Forgot password?
        </Link>
        <Link href="/register" className="text-brand hover:underline">
          Create account
        </Link>
      </div>
      {formError ? (
        <p
          role="alert"
          className="mt-4 rounded-[10px] bg-danger-bg px-3 py-2 text-[13px] leading-5 text-danger"
        >
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="mt-[19px] w-full" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
