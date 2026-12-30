'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { DatasetPreview, DatasetVersionSummary } from '@resqyn/shared';
import { Modal } from '@/components/shell/modal';
import { Button } from '@/components/ui/button';
import { Layers } from '@/components/ui/icons';
import { Label, Textarea } from '@/components/ui/input';
import { Toast } from '@/components/ui/toast';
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
    <>
      <Button
        className="max-md:w-full"
        disabled={!preview.canPublish}
        onClick={() => {
          setError(null);
          setPublished(null);
          setOpen(true);
        }}
      >
        <Layers aria-hidden="true" className="size-4" />
        Publish new version
      </Button>
      <Toast
        message={
          published ? `Dataset ${published} is now published. Researchers see it now.` : null
        }
        onDismiss={() => setPublished(null)}
      />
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
              className="rounded-md bg-danger-bg px-3 py-2 text-[13px] leading-5 text-danger"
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
    </>
  );
}
