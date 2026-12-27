'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { DatasetPreview, DatasetVersionSummary } from '@resqyn/shared';
import { Modal } from '@/components/shell/modal';
import { Button } from '@/components/ui/button';
import { Label, Textarea } from '@/components/ui/input';
import { backend, RequestError } from '@/lib/client-api';

/** "Publish": shows what will change, asks for confirmation, then creates the next version. */
export function PublishDataset({ preview }: { preview: DatasetPreview }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const version = await backend<DatasetVersionSummary>('admin/datasets/publish', {
        method: 'POST',
        body: note.trim() ? { note: note.trim() } : {},
      });
      setPublished(version.label);
      setOpen(false);
      setNote('');
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof RequestError ? caught.message : 'The dataset could not be published.',
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button
        size="lg"
        disabled={!preview.canPublish}
        onClick={() => {
          setError(null);
          setPublished(null);
          setOpen(true);
        }}
      >
        Publish new version
      </Button>
      <div role="status" aria-live="polite">
        {published ? (
          <p className="rounded-[10px] bg-success-bg px-3 py-2 text-[13px] leading-5 text-success">
            Dataset {published} is now published.
          </p>
        ) : null}
      </div>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Publish new version"
        description="Researchers will see the new version immediately. Publishing cannot be edited afterwards; a later version can replace it."
      >
        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-4">
          <p className="text-[13px] leading-5 text-ink">
            {preview.publications.eligible} publications, {preview.studies.eligible} studies and{' '}
            {preview.links.eligible} approved links will be published.
          </p>
          <div className="flex flex-col gap-1">
            <Label htmlFor="publish-note">Note (optional)</Label>
            <Textarea
              id="publish-note"
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          {error ? (
            <p
              role="alert"
              className="rounded-[10px] bg-danger-bg px-3 py-2 text-[13px] leading-5 text-danger"
            >
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Publishing…' : 'Publish'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
