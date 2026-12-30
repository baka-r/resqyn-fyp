import type { CodeLabelCount } from '@resqyn/shared';
import { formatNumber } from '@/lib/format';

/** A small "label ........ count" list for the Coverage, Publications and Studies tabs. */
export function CountList({
  title,
  items,
  empty,
}: {
  title: string;
  items: CodeLabelCount[];
  empty: string;
}) {
  return (
    <section aria-label={title} className="rounded-xl border border-line bg-surface p-4">
      <h3 className="text-[14px] font-semibold leading-5 text-ink">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-3 text-[13px] text-ink-secondary">{empty}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2 text-[13px] leading-5">
          {items.map((item) => (
            <li key={item.code} className="flex items-center justify-between gap-4">
              <span className="text-ink">{item.label}</span>
              <span className="tabular-nums text-ink-secondary">{formatNumber(item.count)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
