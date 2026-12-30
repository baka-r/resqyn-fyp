'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Bookmark } from '@/components/ui/icons';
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
  const router = useRouter();
  const [saved, setSaved] = useState(initiallySaved);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setPending(true);
    setError(null);
    try {
      await backend(`/workspace/records/${kind}/${recordId}`, { method: saved ? 'DELETE' : 'PUT' });
      setSaved(!saved);
      // The saved count in the navigation comes from the server.
      router.refresh();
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
        <Bookmark aria-hidden="true" className={saved ? 'size-4 fill-current' : 'size-4'} />
        {saved ? 'Saved to workspace' : 'Save to workspace'}
      </Button>
      <p role="status" className="text-[12px] leading-4 text-danger [&:not(:empty)]:mt-1">
        {error}
      </p>
    </div>
  );
}
