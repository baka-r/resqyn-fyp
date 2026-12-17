'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/input';
import { Modal } from '@/components/shell/modal';
import { backend, RequestError } from '@/lib/client-api';
import { DISEASE_OPTIONS, importRequest, SOURCE_OPTIONS } from './run-status';

const selectClasses =
  'h-9 w-full rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink';

/** "Run import": pick a source and a disease and queue the job. */
export function RunImportDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<string>(SOURCE_OPTIONS[0].value);
  const [disease, setDisease] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState<string | null>(null);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setError(null);
      setQueued(null);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setQueued(null);
    try {
      const result = await backend<{ jobId: string }>('admin/imports', {
        method: 'POST',
        body: importRequest(source, disease),
      });
      setQueued(result.jobId);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : 'The import could not be queued.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button size="lg" onClick={() => onOpenChange(true)}>
        Run import
      </Button>
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title="Run import"
        description="Fetch records from a source for one disease or for all approved diseases. The run appears in the list when it starts."
      >
        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="import-source">Source</Label>
            <select
              id="import-source"
              value={source}
              onChange={(event) => setSource(event.target.value)}
              className={selectClasses}
            >
              {SOURCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="import-disease">Disease</Label>
            <select
              id="import-disease"
              value={disease}
              onChange={(event) => setDisease(event.target.value)}
              className={selectClasses}
            >
              {DISEASE_OPTIONS.map((option) => (
                <option key={option.slug} value={option.slug}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div aria-live="polite">
            {queued ? (
              <p className="rounded-[10px] bg-success-bg px-3 py-2 text-[13px] leading-5 text-success">
                Import queued (job {queued})
              </p>
            ) : null}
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
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {queued ? 'Close' : 'Cancel'}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Queuing…' : 'Start import'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
