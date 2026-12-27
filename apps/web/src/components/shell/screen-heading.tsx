import type { ReactNode } from 'react';

/**
 * Page title row used by the Ask, Workspace, Admin and Account screens: the 24px title with an
 * optional badge, a 12px description and an optional action on the right.
 */
export function ScreenHeading({
  title,
  badge,
  description,
  trailing,
}: {
  title: string;
  badge?: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 pt-[1px]">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.01em] text-ink">
            {title}
          </h1>
          {badge}
        </div>
        {description ? (
          <p className="mt-[16px] text-[12px] leading-[18px] text-ink-secondary">{description}</p>
        ) : null}
      </div>
      {trailing}
    </div>
  );
}
