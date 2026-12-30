import type { YearCount } from '@resqyn/shared';
import { formatNumber } from '@/lib/format';

/** Vertical bars drawn with plain elements; each bar carries its value as visible text. */
export function YearBars({ data }: { data: YearCount[] }) {
  const max = Math.max(1, ...data.map((point) => point.count));
  return (
    // Many years do not fit a phone: the chart scrolls inside its card, reachable by keyboard.
    <div
      role="region"
      aria-label="Publications by year chart"
      tabIndex={0}
      className="overflow-x-auto"
    >
      <ul
        className="flex h-[220px] items-end justify-around gap-2 sm:gap-4"
        aria-label="Publications by year"
      >
        {data.map((point) => (
          <li
            key={point.year}
            className="flex min-w-[34px] flex-1 flex-col items-center justify-end"
          >
            <span className="mb-1 text-[12px] leading-4 text-ink">{formatNumber(point.count)}</span>
            <div
              className="w-14 max-w-full rounded-t-[6px] rounded-b-[4px] bg-brand"
              style={{ height: `${Math.max(4, Math.round((point.count / max) * 176))}px` }}
            />
            <span className="mt-1.5 text-[12px] leading-4 text-ink-secondary">{point.year}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
