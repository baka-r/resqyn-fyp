'use client';

import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from 'radix-ui';
import type { DiseaseSummary } from '@resqyn/shared';
import { Search } from '@/components/ui/icons';
import { backend } from '@/lib/client-api';
import { cn } from '@/lib/cn';
import { navFor } from './nav';
import { paletteGroups, type PaletteItem } from './palette';

const OPEN_EVENT = 'resqyn:search';

export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/** Search across pages and diseases, opened with Ctrl K or the search button. */
export function CommandPalette({ isAdmin }: { isAdmin: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [diseases, setDiseases] = useState<DiseaseSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    window.addEventListener(OPEN_EVENT, show);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener(OPEN_EVENT, show);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open || diseases) return;
    let cancelled = false;
    backend<DiseaseSummary[]>('diseases')
      .then((list) => !cancelled && setDiseases(list))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [open, diseases]);

  const pages = useMemo(
    () =>
      navFor(isAdmin).flatMap((section) =>
        section.entries.flatMap((entry) =>
          entry.href ? [{ href: entry.href, label: entry.label }] : (entry.children ?? []),
        ),
      ),
    [isAdmin],
  );
  const groups = paletteGroups(query, { pages, diseases: diseases ?? [] });
  const items = groups.flatMap((group) => group.items);
  const current = items[Math.min(active, items.length - 1)];

  function change(next: boolean) {
    setOpen(next);
    if (!next) {
      setQuery('');
      setActive(0);
      setFailed(false);
    }
  }

  function go(item: PaletteItem) {
    change(false);
    router.push(item.href);
  }

  function move(step: number) {
    if (items.length === 0) return;
    const next = (Math.min(active, items.length - 1) + step + items.length) % items.length;
    setActive(next);
    document.getElementById(`palette-${items[next]!.id}`)?.scrollIntoView({ block: 'nearest' });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'Enter' && current) {
      event.preventDefault();
      go(current);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/45" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-3 z-50 flex max-h-[min(560px,calc(100dvh-24px))] w-[calc(100vw-24px)] max-w-[640px] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[0_16px_48px_rgba(15,15,20,0.24)] md:top-[140px] md:max-h-[min(560px,calc(100dvh-180px))]"
        >
          <Dialog.Title className="sr-only">Search Resqyn</Dialog.Title>
          <div className="flex items-center gap-3 border-b-2 border-line px-4 focus-within:border-brand">
            <Search aria-hidden="true" className="size-5 shrink-0 text-ink-secondary" />
            <input
              role="combobox"
              aria-expanded="true"
              aria-controls="palette-list"
              aria-activedescendant={current ? `palette-${current.id}` : undefined}
              aria-label="Search diseases, papers and studies"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Search diseases, papers, studies"
              // The row's bottom border shows the focus.
              className="h-14 min-w-0 flex-1 bg-transparent text-[16px] text-ink placeholder:text-ink-secondary focus-visible:outline-none!"
            />
            <Dialog.Close className="h-7 shrink-0 rounded-sm border border-line px-2 text-[12px] font-medium text-ink-secondary hover:bg-subtle">
              Esc
            </Dialog.Close>
          </div>
          <div
            id="palette-list"
            role="listbox"
            aria-label="Results"
            className="overflow-y-auto p-2"
          >
            {groups.map((group) => (
              <div key={group.title} role="group" aria-label={group.title}>
                <div
                  aria-hidden="true"
                  className="px-3 pb-1 pt-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-secondary"
                >
                  {group.title}
                </div>
                {group.items.map((item) => {
                  const selected = item.id === current?.id;
                  return (
                    <div
                      key={item.id}
                      id={`palette-${item.id}`}
                      role="option"
                      aria-selected={selected}
                      onPointerMove={() => setActive(items.indexOf(item))}
                      onClick={() => go(item)}
                      className={cn(
                        'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 text-[14px] text-ink',
                        selected && 'bg-brand-subtle',
                      )}
                    >
                      <span className="min-w-0 break-words">{item.label}</span>
                      {selected ? (
                        <kbd
                          aria-hidden="true"
                          className="hidden rounded-sm border border-line bg-surface px-2 font-sans text-[12px] text-ink-secondary md:block"
                        >
                          Enter
                        </kbd>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {failed ? (
            <p role="status" className="border-t border-line px-5 py-2 text-[12px] text-warning">
              The disease list could not be loaded, so disease shortcuts are missing.
            </p>
          ) : null}
          <p className="hidden border-t border-line bg-subtle px-5 py-3 text-[12px] text-ink-secondary md:block">
            ↑↓ to move · Enter to open · Esc to close
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
