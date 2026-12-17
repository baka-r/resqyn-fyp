import type { CodeLabelCount } from '@resqyn/shared';

const COLOURS: Record<string, string> = {
  RECRUITING: 'bg-brand',
  ENROLLING_BY_INVITATION: 'bg-brand',
  NOT_YET_RECRUITING: 'bg-[#4aa89f]',
  COMPLETED: 'bg-info',
  ACTIVE_NOT_RECRUITING: 'bg-[#6f8df0]',
  SUSPENDED: 'bg-warning',
  TERMINATED: 'bg-danger',
  WITHDRAWN: 'bg-danger',
  UNKNOWN: 'bg-[#7a7a85]',
};

export function StatusBars({ items }: { items: CodeLabelCount[] }) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <ul className="flex flex-col gap-[10px]">
      {items.map((item) => (
        <li key={item.code}>
          <div className="flex items-baseline justify-between text-[14px] leading-5 text-ink">
            <span>{item.label}</span>
            <span className="text-[12.5px] tabular-nums">{item.count}</span>
          </div>
          <div className="mt-1 h-5 rounded-[6px] bg-muted" role="presentation">
            <div
              className={`h-5 rounded-[6px] ${COLOURS[item.code] ?? 'bg-[#7a7a85]'}`}
              style={{ width: `${Math.max(2, Math.round((item.count / max) * 100))}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
