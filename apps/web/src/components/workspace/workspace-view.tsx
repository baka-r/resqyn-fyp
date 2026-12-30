'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Dialog } from 'radix-ui';
import type { SavedRecord } from '@resqyn/shared';
import { cardTable } from '@/components/records/card-table';
import { Modal } from '@/components/shell/modal';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Bookmark, ExternalLink, FileText, Lock, X } from '@/components/ui/icons';
import { Label, Textarea } from '@/components/ui/input';
import { StateCard } from '@/components/ui/state';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toast } from '@/components/ui/toast';
import { backend, RequestError } from '@/lib/client-api';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { useMediaQuery } from '@/lib/use-media-query';
import {
  canSaveNote,
  NOTE_STATUS_LABEL,
  noteStatus,
  recordHref,
  recordKey,
  savedCountLabel,
} from './note-state';
import { useUnsavedGuard } from './unsaved-guard';

function TypeBadge({ kind }: { kind: SavedRecord['kind'] }) {
  return kind === 'publication' ? (
    <Badge tone="info">Publication</Badge>
  ) : (
    <Badge tone="neutral">Study</Badge>
  );
}

function recordPath(record: SavedRecord) {
  return `workspace/records/${record.kind}/${encodeURIComponent(record.recordId)}`;
}

const errorText = (error: unknown, fallback: string) =>
  error instanceof RequestError ? error.message : fallback;

export function WorkspaceView({
  initial,
  initialKey,
}: {
  initial: SavedRecord[];
  /** A record asked for in the address, e.g. from "Add a note" on Overview. */
  initialKey?: string | undefined;
}) {
  const router = useRouter();
  const wide = useMediaQuery('(min-width: 1024px)', true);
  const asked = initial.find((record) => recordKey(record) === initialKey);
  const [records, setRecords] = useState(initial);
  const [tab, setTab] = useState('saved');
  const [selectedKey, setSelectedKey] = useState<string | null>(
    asked ? initialKey! : initial[0] ? recordKey(initial[0]) : null,
  );
  // Phones and tablets edit the note in a sheet.
  const [sheetOpen, setSheetOpen] = useState(Boolean(asked));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'save' | 'remove' | 'undo' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removed, setRemoved] = useState<SavedRecord | null>(null);
  const [leaving, setLeaving] = useState<{ href: string | null } | null>(null);

  const selected = records.find((record) => recordKey(record) === selectedKey) ?? null;
  const stored = selected?.notes[0]?.body;
  const draft = selected ? (drafts[recordKey(selected)] ?? stored ?? '') : '';
  const status = noteStatus(draft, stored);

  const unsaved = records.filter(
    (record) =>
      noteStatus(
        drafts[recordKey(record)] ?? record.notes[0]?.body ?? '',
        record.notes[0]?.body,
      ) === 'unsaved',
  );
  const onLeave = useCallback((href: string) => setLeaving({ href }), []);
  useUnsavedGuard(unsaved.length > 0, onLeave);

  function select(record: SavedRecord) {
    setSelectedKey(recordKey(record));
    setError(null);
  }

  function edit(record: SavedRecord) {
    select(record);
    setTab('saved');
    setSheetOpen(true);
  }

  function withNote(record: SavedRecord, body: string): SavedRecord {
    return {
      ...record,
      notes: [{ id: record.notes[0]?.id ?? 'new', body, updatedAt: new Date().toISOString() }],
    };
  }

  async function save(record: SavedRecord, text: string): Promise<boolean> {
    const body = text.trim();
    setBusy('save');
    setError(null);
    try {
      await backend(`${recordPath(record)}/note`, { method: 'POST', body: { body } });
      const key = recordKey(record);
      setRecords((list) =>
        list.map((item) => (recordKey(item) === key ? withNote(item, body) : item)),
      );
      setDrafts((all) => ({ ...all, [key]: body }));
      return true;
    } catch (caught) {
      setError(errorText(caught, 'The note could not be saved.'));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function removeRecord(record: SavedRecord) {
    setBusy('remove');
    setError(null);
    try {
      await backend(recordPath(record), { method: 'DELETE' });
      const key = recordKey(record);
      const next = records.filter((item) => recordKey(item) !== key);
      setRecords(next);
      setSelectedKey(next[0] ? recordKey(next[0]) : null);
      setSheetOpen(false);
      setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)));
      setRemoved(record);
      router.refresh();
    } catch (caught) {
      setError(errorText(caught, 'The record could not be removed.'));
    } finally {
      setBusy(null);
    }
  }

  /** Saves the record again and puts its note back. */
  async function undoRemove() {
    if (!removed) return;
    const record = removed;
    setBusy('undo');
    setError(null);
    try {
      await backend(recordPath(record), { method: 'PUT' });
      const note = record.notes[0]?.body;
      if (note) {
        await backend(`${recordPath(record)}/note`, { method: 'POST', body: { body: note } });
      }
      setRecords((list) => [record, ...list].sort((a, b) => b.savedAt.localeCompare(a.savedAt)));
      setSelectedKey(recordKey(record));
      setRemoved(null);
      router.refresh();
    } catch (caught) {
      setError(errorText(caught, 'The record could not be restored.'));
    } finally {
      setBusy(null);
    }
  }

  function discard() {
    const target = leaving?.href ?? null;
    setDrafts({});
    setLeaving(null);
    setSheetOpen(false);
    if (target) router.push(target);
  }

  async function saveAndLeave() {
    for (const record of unsaved) {
      const text = drafts[recordKey(record)] ?? '';
      if (!text.trim() || !(await save(record, text))) {
        setLeaving(null);
        return;
      }
    }
    const target = leaving?.href ?? null;
    setLeaving(null);
    setSheetOpen(false);
    if (target) router.push(target);
  }

  function onSheetChange(open: boolean) {
    if (!open && status === 'unsaved') setLeaving({ href: null });
    else setSheetOpen(open);
  }

  const notes = records.filter((record) => record.notes.length > 0);

  const editor = selected ? (
    <>
      <p className="line-clamp-3 text-[14px] font-semibold leading-5 text-ink">{selected.title}</p>
      <p className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-brand-subtle px-2.5 py-1 text-[12px] font-semibold text-brand">
        <Lock aria-hidden="true" className="size-3.5" />
        Private, never used by the AI
      </p>
      <Label htmlFor="private-note" className="sr-only">
        Private note for {selected.title}
      </Label>
      <Textarea
        id="private-note"
        value={draft}
        onChange={(event) =>
          setDrafts((all) => ({ ...all, [recordKey(selected)]: event.target.value }))
        }
        maxLength={5000}
        placeholder="Add your research notes here."
        aria-describedby="private-note-hint"
        className="mt-3 h-44 resize-y"
      />
      <p id="private-note-hint" className="mt-2 text-[12px] leading-[18px] text-ink-secondary">
        Keep personal health information out of notes.
      </p>
      <p role="status" className="mt-2 text-[12px] leading-4 text-ink-secondary">
        {NOTE_STATUS_LABEL[status]}
      </p>
      {error ? (
        <p role="alert" className="mt-2 text-[13px] leading-5 text-danger">
          {error}
        </p>
      ) : null}
      <Button
        size="lg"
        className="mt-3 w-full"
        disabled={busy !== null || !canSaveNote(draft, stored)}
        onClick={() => void save(selected, draft)}
      >
        {busy === 'save' ? 'Saving…' : 'Save note'}
      </Button>
      <Button
        variant="ghost"
        size="md"
        className="mt-2 w-full text-danger"
        disabled={busy !== null}
        onClick={() => void removeRecord(selected)}
        aria-label={`Remove from saved records: ${selected.title}`}
      >
        {busy === 'remove' ? 'Removing…' : 'Remove from saved records'}
      </Button>
    </>
  ) : null;

  return (
    <>
      <Tabs value={tab} onValueChange={setTab} className="mt-4">
        <TabsList>
          <TabsTrigger value="saved">Saved records</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
        </TabsList>

        <TabsContent value="saved" className="pt-4">
          {records.length === 0 ? (
            <StateCard
              icon={<Bookmark className="size-6" />}
              title="No saved records yet"
              action={
                <>
                  <Link href="/publications" className={buttonVariants()}>
                    Browse publications
                  </Link>
                  <Link href="/studies" className={buttonVariants({ variant: 'outline' })}>
                    Browse studies
                  </Link>
                </>
              }
            >
              Save a publication or study to keep it here with a private note.
            </StateCard>
          ) : (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]">
              <div className="min-w-0">
                <TableShell className={cardTable.shell}>
                  <Table role="table" className={cn('table-fixed', cardTable.table)}>
                    <caption className="sr-only">
                      Saved records. Select a title to edit its private note.
                    </caption>
                    <thead role="rowgroup" className={cardTable.head}>
                      <tr role="row">
                        <Th role="columnheader" className="w-[124px]">
                          Type
                        </Th>
                        <Th role="columnheader">Title</Th>
                        <Th role="columnheader" className="w-[112px]">
                          Saved
                        </Th>
                        <Th role="columnheader" className="w-[92px]">
                          Open
                        </Th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup" className={cardTable.body}>
                      {records.map((record) => {
                        const isSelected = recordKey(record) === selectedKey;
                        return (
                          <Tr
                            key={recordKey(record)}
                            role="row"
                            className={cn(cardTable.row, isSelected && 'lg:bg-brand-subtle')}
                          >
                            <Td
                              role="cell"
                              className={cn(
                                cardTable.cell,
                                cardTable.marker,
                                isSelected && cardTable.markerOn,
                              )}
                            >
                              <TypeBadge kind={record.kind} />
                            </Td>
                            <Td
                              role="cell"
                              className={cn(cardTable.cell, 'max-lg:order-3 max-lg:col-span-2')}
                            >
                              <button
                                type="button"
                                onClick={() => select(record)}
                                aria-pressed={isSelected}
                                className="block w-full rounded-sm text-left text-[14px] font-semibold leading-5 text-ink hover:underline max-lg:pointer-events-none"
                              >
                                <span className="line-clamp-2">{record.title}</span>
                              </button>
                              <p className="mt-1 text-[12px] leading-[18px] text-ink-secondary">
                                {record.subtitle}
                              </p>
                            </Td>
                            <Td
                              role="cell"
                              className={cn(
                                cardTable.cell,
                                'text-ink-secondary max-lg:order-2 max-lg:justify-self-end max-lg:text-[12px]',
                              )}
                            >
                              {formatDate(record.savedAt)}
                            </Td>
                            <Td
                              role="cell"
                              className={cn(cardTable.cell, 'max-lg:order-4 max-lg:col-span-2')}
                            >
                              <Link
                                href={recordHref(record)}
                                aria-label={`Open ${record.title}`}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-md text-[13px] font-semibold text-brand hover:underline max-lg:hidden"
                              >
                                Open
                                <ExternalLink aria-hidden="true" className="size-4" />
                              </Link>
                              <Button
                                variant="outline"
                                className="w-full lg:hidden"
                                onClick={() => edit(record)}
                              >
                                Open and edit note
                              </Button>
                            </Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableShell>
                <p className="mt-3 text-[13px] leading-5 text-ink-secondary">
                  {savedCountLabel(records.length)}
                </p>
              </div>
              {selected && wide ? (
                <Card className="flex flex-col p-5 max-lg:hidden">
                  <h2 className="mb-3 text-[16px] font-semibold leading-6 text-ink">
                    Private note
                  </h2>
                  {editor}
                </Card>
              ) : null}
            </div>
          )}
        </TabsContent>

        <TabsContent value="notes" className="pt-4">
          {notes.length === 0 ? (
            <StateCard icon={<FileText className="size-6" />} title="No notes yet">
              Select a saved record and write a private note. It appears here and is never used by
              the AI.
            </StateCard>
          ) : (
            <ul className="grid max-w-[880px] gap-3">
              {notes.map((record) => (
                <li key={recordKey(record)}>
                  <Card className="p-4 md:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <TypeBadge kind={record.kind} />
                      <span className="text-[12px] text-ink-secondary">
                        Note updated {formatDate(record.notes[0]?.updatedAt)}
                      </span>
                    </div>
                    <h2 className="mt-3 text-[14px] font-semibold leading-5 text-ink">
                      {record.title}
                    </h2>
                    <p className="text-[12px] leading-[18px] text-ink-secondary">
                      {record.subtitle}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-[13.5px] leading-5 text-ink">
                      {record.notes[0]?.body}
                    </p>
                    <Button variant="outline" className="mt-3" onClick={() => edit(record)}>
                      Edit note
                    </Button>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      <Dialog.Root open={!wide && sheetOpen && selected !== null} onOpenChange={onSheetChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-x-0 bottom-0 z-40 flex max-h-[92dvh] flex-col overflow-y-auto rounded-t-xl bg-surface px-5 pb-5 pt-2 md:left-1/2 md:max-w-[560px] md:-translate-x-1/2"
          >
            <div className="mb-2 flex items-center justify-between">
              <Dialog.Title className="text-[18px] font-semibold text-ink">
                Private note
              </Dialog.Title>
              <Dialog.Close
                aria-label="Close note"
                className="-mr-2 flex size-11 items-center justify-center rounded-md hover:bg-subtle"
              >
                <X aria-hidden="true" className="size-5" />
              </Dialog.Close>
            </div>
            {editor}
            {selected ? (
              <Link
                href={recordHref(selected)}
                className={cn(buttonVariants({ variant: 'link' }), 'mt-2')}
              >
                Open the record
              </Link>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Modal
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
        title="Leave without saving?"
        description="Your note has changes that are not saved yet."
      >
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={discard}>
            Discard changes
          </Button>
          <Button disabled={busy !== null} onClick={() => void saveAndLeave()}>
            Save note
          </Button>
        </div>
      </Modal>

      <Toast
        message={removed ? (error ?? 'Removed from saved records.') : null}
        action={
          <Button
            variant="ghost"
            className="text-white hover:bg-white/10"
            disabled={busy !== null}
            onClick={() => void undoRemove()}
          >
            Undo
          </Button>
        }
        onDismiss={() => setRemoved(null)}
      />
    </>
  );
}
