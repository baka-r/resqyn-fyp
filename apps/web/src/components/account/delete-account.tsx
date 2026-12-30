'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/shell/modal';
import { backend, request, RequestError } from '@/lib/client-api';

/** "Delete account" with a confirmation dialog: deleting cannot be undone. */
export function DeleteAccount() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await backend('account', { method: 'DELETE' });
      await request('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
      router.replace('/sign-in');
      router.refresh();
    } catch (caught) {
      setBusy(false);
      setError(
        caught instanceof RequestError ? caught.message : 'The account could not be deleted.',
      );
    }
  }

  return (
    <>
      <Button
        variant="danger"
        size="md"
        className="mt-4 w-full md:w-auto"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Delete account
      </Button>
      <Modal
        open={open}
        onOpenChange={(next) => !busy && setOpen(next)}
        title="Delete your account?"
        description="This deletes your account, your saved records and your private notes. It cannot be undone."
      >
        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-[10px] bg-danger-bg px-3 py-2 text-[13px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
            Keep my account
          </Button>
          <Button variant="danger" onClick={confirm} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete account'}
          </Button>
        </div>
      </Modal>
    </>
  );
}
