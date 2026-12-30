import type { ReactNode } from 'react';
import { Logo } from '@/components/shell/logo';
import { Check } from '@/components/ui/icons';
import { cn } from '@/lib/cn';

const POINTS = [
  'Publications and registered studies for six pilot diseases',
  'Every record links back to its original source',
  'Private notes that the AI never reads',
];

/** Charcoal over the photo: enough at the top for the logo and at the bottom for the text. */
const SHADE =
  'linear-gradient(to bottom, rgb(36 36 36 / 0.66) 0%, rgb(36 36 36 / 0.12) 22%, rgb(36 36 36 / 0.4) 45%, rgb(36 36 36 / 0.84) 60%, rgb(36 36 36 / 0.96) 100%)';

/**
 * The public pages: a photograph with what Resqyn offers beside the form (a band above it on
 * narrow screens). The photographs show no real people.
 */
export function AuthShell({
  photo,
  title,
  description,
  bandHeadline = false,
  children,
}: {
  photo: 'signin' | 'register' | 'forgot';
  title: string;
  description: string;
  /** Show the headline in the phone photo band too (sign-in). */
  bandHeadline?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas lg:flex-row">
      <div
        className={cn(
          'on-dark relative shrink-0 overflow-hidden bg-nav lg:sticky lg:top-0 lg:h-screen lg:w-[44.4%]',
          bandHeadline ? 'h-[270px]' : 'h-[220px]',
        )}
      >
        <picture>
          <source media="(max-width: 1023px)" srcSet={`/images/auth-${photo}-band.webp`} />
          {/* Decorative, already sized and compressed: next/image would add nothing here. */}
          <img
            src={`/images/auth-${photo}.webp`}
            alt=""
            className="absolute inset-0 size-full object-cover"
          />
        </picture>
        <div aria-hidden="true" className="absolute inset-0" style={{ background: SHADE }} />
        <div className="relative flex h-full flex-col justify-between p-5 max-lg:pt-12 lg:p-16">
          <Logo size="panel" light />
          <div className={cn('pb-14 lg:pb-0', !bandHeadline && 'max-lg:hidden')}>
            <p className="max-w-[500px] text-[22px] font-semibold leading-7 text-white lg:text-[40px] lg:leading-[48px]">
              Connected biomedical evidence, with its sources.
            </p>
            <ul className="mt-6 flex flex-col gap-3 max-lg:hidden">
              {POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 text-[15px] leading-6 text-white">
                  <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-clay" />
                  {point}
                </li>
              ))}
            </ul>
            <p className="mt-10 text-[13px] leading-5 text-nav-text max-lg:hidden">
              Research information only. Not diagnosis or treatment advice.
            </p>
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-center px-5 pb-6 lg:justify-center lg:py-10">
        <section
          aria-labelledby="auth-title"
          className={cn(
            bandHeadline ? '-mt-11' : '-mt-[70px]',
            'relative w-full max-w-[480px] rounded-xl border border-line bg-surface p-6 shadow-[0_8px_32px_rgba(36,36,36,0.08)] md:p-10 lg:mt-0',
          )}
        >
          <h1
            id="auth-title"
            className="text-[24px] font-semibold leading-8 tracking-[-0.01em] text-ink md:text-[28px] md:leading-9"
          >
            {title}
          </h1>
          <p className="mt-1 text-[14px] leading-[22px] text-ink-secondary">{description}</p>
          {children}
        </section>
        <p className="mt-6 text-center text-[13px] leading-5 text-ink-secondary lg:hidden">
          Research information only. Not medical advice.
        </p>
      </div>
    </div>
  );
}
