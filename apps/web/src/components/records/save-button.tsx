'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { backend, RequestError } from '@/lib/client-api';

/** Saves or removes a publication/study in the signed-in user's private workspace. */
export function SaveToWorkspaceButton({
  kind,
  recordId,
  initiallySaved,
}: {
  kind: 'publication' | 'study';
  recordId: string;
  initiallySaved: boolean;
}) {
  const [saved, setSaved] = useState(initiallySaved);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setPending(true);
    setError(null);
    try {
      await backend(`/workspace/records/${kind}/${recordId}`, { method: saved ? 'DELETE' : 'PUT' });
      setSaved(!saved);
    } catch (caught) {
      setError(
        caught instanceof RequestError ? caught.message : 'Could not update your workspace.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <Button
        variant="outline"
        size="lg"
        className="w-full"
        onClick={toggle}
        disabled={pending}
        aria-pressed={saved}
      >
        {saved ? 'Saved to workspace' : 'Save to workspace'}
      </Button>
      <p role="status" className="mt-1 min-h-0 text-[12px] leading-4 text-danger">
        {error}
      </p>
    </div>
  );
}
