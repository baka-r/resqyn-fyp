import { formatNumber } from '@/lib/format';

export interface BarItem {
  key: string;
  label: string;
  count: number;
  /** Tailwind background class of the filled part. */
  tone: string;
  /** Shown in place of the bare number, e.g. "12 papers · 3 studies". */
  detail?: string;
}

export const STATUS_TONES: Record<string, string> = {
  RECRUITING: 'bg-brand',
  ENROLLING_BY_INVITATION: 'bg-brand',
  NOT_YET_RECRUITING: 'bg-clay',
  COMPLETED: 'bg-info',
  ACTIVE_NOT_RECRUITING: 'bg-stone',
  SUSPENDED: 'bg-warning',
  TERMINATED: 'bg-danger',
  WITHDRAWN: 'bg-danger',
  UNKNOWN: 'bg-ink-secondary',
};

/** Labelled horizontal bars; the number is text, the bar only compares. */
export function Bars({
  items,
  inline = false,
}: {
  items: BarItem[];
  /** One line per item from 768px: label, bar, number. */
  inline?: boolean;
}) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li
          key={item.key}
          className={
            inline
              ? 'md:grid md:grid-cols-[160px_minmax(0,1fr)_48px] md:items-center md:gap-x-4'
              : ''
          }
        >
          <div
            className={`flex items-baseline justify-between gap-3 text-[13.5px] leading-5 text-ink ${inline ? 'md:contents' : ''}`}
          >
            <span className="min-w-0">{item.label}</span>
            {/* The longer line needs room: phones show the number alone. */}
            {item.detail ? (
              <span className="text-right text-[12px] tabular-nums text-ink-secondary max-md:hidden">
                {item.detail}
              </span>
            ) : null}
            <span
              className={`font-semibold tabular-nums ${item.detail ? 'md:hidden' : ''} ${inline ? 'md:order-3 md:text-right' : ''}`}
            >
              {formatNumber(item.count)}
            </span>
          </div>
          <div
            aria-hidden="true"
            className={`mt-1.5 h-2 rounded-full bg-muted ${inline ? 'md:order-2 md:mt-0' : ''}`}
          >
            <div
              className={`h-2 rounded-full ${item.tone}`}
              style={{ width: `${Math.max(2, Math.round((item.count / max) * 100))}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
