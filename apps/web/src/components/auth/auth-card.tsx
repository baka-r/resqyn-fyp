import type { ReactNode } from 'react';
import { Logo } from '@/components/shell/logo';

/** Centered card on the grey canvas shared by sign-in and registration (Figma S01, S02). */
export function AuthCard({
  title,
  description,
  topOffset,
  descriptionClassName = 'text-[15.7px]',
  footnote,
  children,
}: {
  title: string;
  description: string;
  /** Distance from the top of the page, as drawn in Figma. */
  topOffset: number;
  /** Font size of the description; the two Figma screens draw it at different sizes. */
  descriptionClassName?: string;
  footnote: string;
  children: ReactNode;
}) {
  return (
    <div
      className="flex w-[420px] max-w-full flex-col items-center px-4 sm:px-0"
      style={{ paddingTop: topOffset }}
    >
      <section
        aria-labelledby="auth-title"
        className="w-full rounded-[20px] bg-surface p-8 shadow-[0_6px_24px_rgba(15,15,20,0.10),0_1px_3px_rgba(15,15,20,0.06)]"
      >
        <Logo />
        <h1
          id="auth-title"
          className="mt-[22px] text-[24px] font-semibold leading-[30px] tracking-[-0.01em] text-ink"
        >
          {title}
        </h1>
        <p className={`mt-[4px] leading-[22px] text-ink-secondary ${descriptionClassName}`}>
          {description}
        </p>
        {children}
      </section>
      <p className="mt-[26px] whitespace-nowrap text-center text-[13px] leading-5 text-ink-secondary">
        {footnote}
      </p>
    </div>
  );
}
