'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { registerSchema } from '@resqyn/shared';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, Input } from '@/components/ui/input';
import { issuesByField, request, RequestError } from '@/lib/client-api';

export function RegisterForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parsed = registerSchema.safeParse({
      fullName: data.get('fullName'),
      email: data.get('email'),
      password: data.get('password'),
      acceptPrivacy: data.get('acceptPrivacy') === 'on',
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
      await request('/api/auth/register', { method: 'POST', body: parsed.data });
      router.replace('/sign-in?registered=1');
    } catch (error) {
      setBusy(false);
      const fields = issuesByField(error);
      if (error instanceof RequestError && error.code === 'email_exists') {
        setErrors({ email: error.message });
      } else if (Object.keys(fields).length > 0) {
        setErrors(fields);
      } else {
        setFormError(
          error instanceof RequestError ? error.message : 'Something went wrong. Try again.',
        );
      }
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col">
      <Field id="fullName" label="Full name" error={errors['fullName']}>
        {(aria) => <Input {...aria} name="fullName" autoComplete="name" placeholder="Your name" />}
      </Field>
      <Field id="email" label="University email" error={errors['email']} className="mt-4">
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
      <Field id="password" label="Password" error={errors['password']} className="mt-4">
        {(aria) => (
          <Input
            {...aria}
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 12 characters"
          />
        )}
      </Field>
      <div className="mt-3">
        <label className="flex min-h-11 items-center gap-2 text-[13.5px] leading-5 text-ink">
          <Checkbox
            name="acceptPrivacy"
            aria-invalid={Boolean(errors['acceptPrivacy'])}
            aria-describedby={errors['acceptPrivacy'] ? 'privacy-error' : undefined}
          />
          I have read the privacy notice
        </label>
        {errors['acceptPrivacy'] ? (
          <p id="privacy-error" className="mt-1 text-[12px] leading-4 text-danger">
            {errors['acceptPrivacy']}
          </p>
        ) : null}
      </div>
      {formError ? (
        <p
          role="alert"
          className="mt-4 rounded-md bg-danger-bg px-3 py-2 text-[13px] leading-5 text-danger"
        >
          {formError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="mt-4 w-full" disabled={busy}>
        {busy ? 'Creating account…' : 'Create account'}
      </Button>
      <p className="mt-4 text-center text-[13.5px] leading-6 text-ink-secondary">
        Already have an account?{' '}
        <Link href="/sign-in" className="font-semibold text-brand underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
