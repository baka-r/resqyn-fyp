'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { backend, issuesByField, RequestError } from '@/lib/client-api';
import { planAccountSave, type AccountValues } from './validation';

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };

export function AccountForm({ displayName, email }: { displayName: string | null; email: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(displayName ?? '');
  const [values, setValues] = useState<AccountValues>({
    displayName: displayName ?? '',
    ...EMPTY_PASSWORDS,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function change(field: keyof AccountValues) {
    return (event: React.ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
      setMessage(null);
    };
  }

  function cancel() {
    setValues({ displayName: saved, ...EMPTY_PASSWORDS });
    setErrors({});
    setMessage(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const plan = planAccountSave(values, saved);
    if (!plan.hasChanges) {
      setErrors({});
      setMessage({ tone: 'success', text: 'There is nothing to save.' });
      return;
    }
    if (Object.keys(plan.errors).length > 0) {
      setErrors(plan.errors);
      setMessage({ tone: 'error', text: 'Check the highlighted fields.' });
      return;
    }
    setErrors({});
    setMessage(null);
    setBusy(true);
    const done: string[] = [];
    try {
      if (plan.profile) {
        await backend('account/profile', { method: 'PATCH', body: plan.profile });
        setSaved(plan.profile.displayName);
        setValues((current) => ({ ...current, displayName: plan.profile!.displayName }));
        done.push('Name updated');
      }
      if (plan.password) {
        await backend('account/password', { method: 'POST', body: plan.password });
        setValues((current) => ({ ...current, ...EMPTY_PASSWORDS }));
        done.push('Password changed');
      }
      setMessage({ tone: 'success', text: `${done.join('. ')}.` });
      router.refresh();
    } catch (error) {
      const fields = issuesByField(error);
      if (Object.keys(fields).length > 0) setErrors(fields);
      setMessage({
        tone: 'error',
        text: [
          ...done,
          error instanceof RequestError ? error.message : 'Something went wrong. Try again.',
        ].join('. '),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <Card className="p-6">
        <h2 className="text-[18px] font-semibold leading-7 text-ink">Profile</h2>
        <div className="mt-[14px] grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field id="account-name" label="Name" error={errors['displayName']} className="gap-2">
            {(aria) => (
              <Input
                {...aria}
                name="displayName"
                autoComplete="name"
                value={values.displayName}
                onChange={change('displayName')}
                placeholder="Your name"
                className="h-9 text-[12px]"
              />
            )}
          </Field>
          <Field
            id="account-email"
            label="Email"
            hint="Changing your email is not supported yet."
            className="gap-2"
          >
            {(aria) => (
              <Input
                {...aria}
                name="email"
                type="email"
                value={email}
                readOnly
                className="h-9 bg-subtle text-[12px] text-ink-secondary"
              />
            )}
          </Field>
        </div>
      </Card>

      <Card className="mt-4 p-6">
        <h2 className="text-[18px] font-semibold leading-7 text-ink">Change password</h2>
        <p className="mt-[15px] text-[12px] leading-[18px] text-ink-secondary">
          Use your current password to set a new one. Leave these fields empty to keep it.
        </p>
        <Field
          id="account-current-password"
          label="Current password"
          error={errors['currentPassword']}
          className="mt-[15px] gap-2"
        >
          {(aria) => (
            <Input
              {...aria}
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              value={values.currentPassword}
              onChange={change('currentPassword')}
              placeholder="Enter current password"
              className="h-9 text-[12px]"
            />
          )}
        </Field>
        <div className="mt-[16px] grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field
            id="account-new-password"
            label="New password"
            error={errors['newPassword']}
            className="gap-2"
          >
            {(aria) => (
              <Input
                {...aria}
                name="newPassword"
                type="password"
                autoComplete="new-password"
                value={values.newPassword}
                onChange={change('newPassword')}
                placeholder="Enter new password"
                className="h-9 text-[12px]"
              />
            )}
          </Field>
          <Field
            id="account-confirm-password"
            label="Confirm new password"
            error={errors['confirmPassword']}
            className="gap-2"
          >
            {(aria) => (
              <Input
                {...aria}
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={values.confirmPassword}
                onChange={change('confirmPassword')}
                placeholder="Repeat new password"
                className="h-9 text-[12px]"
              />
            )}
          </Field>
        </div>
        <p className="mt-[15px] text-[12px] leading-[18px] text-ink-secondary">
          Use at least 12 characters. Passwords are never shown.
        </p>
      </Card>

      <div className="mt-4 flex items-center gap-3">
        <Button
          type="submit"
          size="lg"
          className="h-8 rounded-[10px] px-4 text-[12px]"
          disabled={busy}
        >
          {busy ? 'Saving…' : 'Save changes'}
        </Button>
        <Button
          size="lg"
          variant="ghost"
          className="h-8 rounded-[10px] px-4 text-[12px]"
          onClick={cancel}
          disabled={busy}
        >
          Cancel
        </Button>
        <p
          role={message?.tone === 'error' ? 'alert' : 'status'}
          className={
            message?.tone === 'error'
              ? 'text-[12px] leading-[18px] text-danger'
              : 'text-[12px] leading-[18px] text-success'
          }
        >
          {message?.text ?? ''}
        </p>
      </div>
    </form>
  );
}
