'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { SavedRecord } from '@resqyn/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ExternalLink, Shield } from '@/components/ui/icons';
import { Label, Textarea } from '@/components/ui/input';
import { Table, TableShell, Td, Th, Tr } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { backend, RequestError } from '@/lib/client-api';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import {
  canSaveNote,
  NOTE_STATUS_LABEL,
  noteStatus,
  recordHref,
  recordKey,
  savedCountLabel,
} from './note-state';

function TypeBadge({ kind }: { kind: SavedRecord['kind'] }) {
  return kind === 'publication' ? (
    <Badge tone="info">Publication</Badge>
  ) : (
    <Badge tone="neutral">Study</Badge>
  );
}

function recordPath(record: SavedRecord) {
  return `${record.kind}/${encodeURIComponent(record.recordId)}`;
}

export function WorkspaceView({ initial }: { initial: SavedRecord[] }) {
  const [records, setRecords] = useState(initial);
  const [tab, setTab] = useState('saved');
  const [selectedKey, setSelectedKey] = useState<string | null>(
    initial[0] ? recordKey(initial[0]) : null,
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  const selected = records.find((record) => recordKey(record) === selectedKey) ?? null;
  const stored = selected?.notes[0]?.body;
  const draft = selected ? (drafts[recordKey(selected)] ?? stored ?? '') : '';
  const status = noteStatus(draft, stored);

  function select(record: SavedRecord) {
    setSelectedKey(recordKey(record));
    setMessage(null);
  }

  async function saveNote() {
    if (!selected || !canSaveNote(draft, stored)) return;
    setBusy('save');
    setMessage(null);
    try {
      const body = draft.trim();
      await backend(`workspace/records/${recordPath(selected)}/note`, {
        method: 'POST',
        body: { body },
      });
      const key = recordKey(selected);
      setRecords((list) =>
        list.map((record) =>
          recordKey(record) === key
            ? {
                ...record,
                notes: [
                  {
                    id: record.notes[0]?.id ?? 'new',
                    body,
                    updatedAt: new Date().toISOString(),
                  },
                ],
              }
            : record,
        ),
      );
      setDrafts((all) => ({ ...all, [key]: body }));
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof RequestError ? error.message : 'The note could not be saved.',
      });
    } finally {
      setBusy(null);
    }
  }

  async function removeRecord() {
    if (!selected) return;
    setBusy('remove');
    setMessage(null);
    try {
      await backend(`workspace/records/${recordPath(selected)}`, { method: 'DELETE' });
      const key = recordKey(selected);
      const next = records.filter((record) => recordKey(record) !== key);
      setRecords(next);
      setSelectedKey(next[0] ? recordKey(next[0]) : null);
      setMessage({ tone: 'info', text: `Removed “${selected.title}” from your saved records.` });
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof RequestError ? error.message : 'The record could not be removed.',
      });
    } finally {
      setBusy(null);
    }
  }

  const notes = records.filter((record) => record.notes.length > 0);

  return (
    <Tabs value={tab} onValueChange={setTab} className="mt-[5px]">
      <TabsList className="gap-6 border-b-0 px-1">
        <TabsTrigger value="saved" className="pb-2 text-[12px]">
          Saved records
        </TabsTrigger>
        <TabsTrigger value="notes" className="pb-2 text-[12px]">
          Notes
        </TabsTrigger>
      </TabsList>
      <div role="status" className="sr-only">
        {message?.tone === 'info' ? message.text : ''}
      </div>

      <TabsContent value="saved" className="mt-[15px]">
        {records.length === 0 ? (
          <Card className="p-6">
            <h2 className="text-[18px] font-semibold leading-7 text-ink">No saved records yet</h2>
            <p className="mt-2 max-w-[560px] text-[13px] leading-5 text-ink-secondary">
              Open a record in{' '}
              <Link href="/publications" className="text-brand hover:underline">
                Publications
              </Link>{' '}
              or{' '}
              <Link href="/studies" className="text-brand hover:underline">
                Studies
              </Link>{' '}
              and choose Save to keep it here with a private note.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_366px]">
            <div>
              <TableShell>
                <Table className="table-fixed">
                  <caption className="sr-only">
                    Saved records. Select a title to edit its private note.
                  </caption>
                  <colgroup>
                    <col className="w-[116px]" />
                    <col />
                    <col className="w-[146px]" />
                    <col className="w-[130px]" />
                  </colgroup>
                  <thead>
                    <tr>
                      <Th className="h-[47px]">Type</Th>
                      <Th className="h-[47px]">Title</Th>
                      <Th className="h-[47px]">Saved date</Th>
                      <Th className="h-[47px]">Open</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => {
                      const isSelected = recordKey(record) === selectedKey;
                      return (
                        <Tr
                          key={recordKey(record)}
                          aria-selected={isSelected}
                          onClick={() => select(record)}
                          className={cn('cursor-pointer', isSelected && 'bg-subtle')}
                        >
                          <Td className="py-4">
                            <TypeBadge kind={record.kind} />
                          </Td>
                          <Td className="py-4">
                            <button
                              type="button"
                              onClick={() => select(record)}
                              aria-pressed={isSelected}
                              className="block max-w-full truncate rounded text-left text-[14px] leading-[22px] text-ink"
                            >
                              {record.title}
                            </button>
                            <p className="mt-1 text-[12px] leading-[18px] text-ink-secondary">
                              {record.subtitle}
                            </p>
                          </Td>
                          <Td className="py-4 text-[12px] text-ink-secondary">
                            {formatDate(record.savedAt)}
                          </Td>
                          <Td className="py-4">
                            <Link
                              href={recordHref(record)}
                              aria-label={`Open ${record.title}`}
                              className="ml-3 inline-flex items-center gap-[22px] rounded text-[12px] text-ink"
                            >
                              Open
                              <ExternalLink
                                aria-hidden="true"
                                className="size-5"
                                strokeWidth={1.5}
                              />
                            </Link>
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableShell>
              <p className="mt-[16px] text-[12px] leading-5 text-ink-secondary">
                {savedCountLabel(records.length)}
              </p>
              {message?.tone === 'error' ? (
                <p role="alert" className="mt-3 text-[13px] leading-5 text-danger">
                  {message.text}
                </p>
              ) : null}
            </div>
            {selected ? (
              <Card className="flex min-h-[526px] flex-col bg-subtle p-6">
                <h2 className="text-[18px] font-semibold leading-7 text-ink">Private note</h2>
                <p className="mt-[10px] line-clamp-2 text-[14px] font-semibold leading-[22px] text-ink">
                  {selected.title}
                </p>
                <p className="mt-[14px] flex items-center gap-2 text-[12px] leading-5 text-ink">
                  <Shield aria-hidden="true" className="size-5" strokeWidth={1.75} />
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
                  className="mt-[10px] h-[204px] resize-none px-3 py-3 text-[12px]"
                />
                <p
                  id="private-note-hint"
                  className="mt-[15px] text-[12px] leading-5 text-ink-secondary"
                >
                  Keep personal health information out of notes.
                </p>
                <div className="mt-[14px] flex items-center gap-3">
                  <Button
                    size="lg"
                    className="h-8 rounded-lg px-4 text-[12px]"
                    disabled={busy !== null || !canSaveNote(draft, stored)}
                    onClick={saveNote}
                  >
                    {busy === 'save' ? 'Saving…' : 'Save'}
                  </Button>
                  <span role="status" className="text-[12px] leading-5 text-ink-secondary">
                    {NOTE_STATUS_LABEL[status]}
                  </span>
                </div>
                <div className="mt-auto pt-4">
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busy !== null}
                    onClick={removeRecord}
                    aria-label={`Remove ${selected.title} from saved records`}
                  >
                    {busy === 'remove' ? 'Removing…' : 'Remove from saved records'}
                  </Button>
                </div>
              </Card>
            ) : null}
          </div>
        )}
      </TabsContent>

      <TabsContent value="notes" className="mt-[15px]">
        {notes.length === 0 ? (
          <Card className="p-6">
            <h2 className="text-[18px] font-semibold leading-7 text-ink">No notes yet</h2>
            <p className="mt-2 text-[13px] leading-5 text-ink-secondary">
              Select a saved record and write a private note. It appears here and is never used by
              the AI.
            </p>
          </Card>
        ) : (
          <ul className="flex max-w-[770px] flex-col gap-3">
            {notes.map((record) => (
              <li key={recordKey(record)}>
                <Card className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <TypeBadge kind={record.kind} />
                      <div>
                        <h2 className="text-[14px] font-semibold leading-[22px] text-ink">
                          {record.title}
                        </h2>
                        <p className="text-[12px] leading-[18px] text-ink-secondary">
                          {record.subtitle} &bull; Note updated{' '}
                          {formatDate(record.notes[0]?.updatedAt)}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        select(record);
                        setTab('saved');
                      }}
                    >
                      Edit
                    </Button>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-[13px] leading-5 text-ink">
                    {record.notes[0]?.body}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </TabsContent>
    </Tabs>
  );
}
