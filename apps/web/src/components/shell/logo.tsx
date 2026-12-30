import { useId } from 'react';
import { cn } from '@/lib/cn';

/* The palette colours are fixed here on purpose: a logo does not follow the theme. */

/** Cross and helix only. The orbit and DNA lines do not read below about 48px. */
function SmallMark({ className, light }: { className: string; light?: boolean }) {
  return (
    <svg viewBox="227 231 800 800" aria-hidden="true" className={className}>
      <path
        fill={light ? '#F3F0EA' : '#242424'}
        d="M493 433V301C493 262 524 231 563 231H680C711 231 735 246 748 268C722 312 686 330 640 353C580 383 520 402 493 433Z"
      />
      <path
        fill="#8D8A84"
        d="M302 517H461C463 576 498 620 556 648C592 666 618 678 626 691C590 701 556 724 525 753H302C272 753 247 728 247 698V572C247 542 272 517 302 517Z"
      />
      <path
        fill="#C3A78E"
        d="M765 544C776 529 792 519 812 519H952C982 519 1007 544 1007 574V698C1007 728 982 753 952 753H790C772 753 762 760 758 776C748 748 732 732 708 727C752 697 786 650 786 602C786 580 778 560 765 544Z"
      />
      <path
        fill="#7A4F3A"
        d="M708 727C740 732 758 757 758 792V960C758 999 727 1030 688 1030H563C524 1030 493 999 493 960V938C500 896 532 856 576 818C616 783 664 746 708 727Z"
      />
      <path
        fill="#C3A78E"
        d="M748 270C753 302 745 342 712 380C662 437 565 478 538 555C533 570 529 583 527 595C512 574 504 550 504 524C505 468 543 433 598 402C658 368 718 336 748 270Z"
      />
    </svg>
  );
}

/** The full mark, with the orbit and DNA lines. Gaps are cut out, so it works on any background. */
function FullMark({ className }: { className: string }) {
  const id = useId();
  const cut = `${id}cut`;
  const out = `${id}out`;
  return (
    <svg viewBox="227 231 800 800" aria-hidden="true" className={className}>
      <mask id={cut} maskUnits="userSpaceOnUse" x="0" y="0" width="1254" height="1254">
        <rect width="1254" height="1254" fill="#fff" />
        <path
          d="M478 831A230 230 0 0 1 492 417M735 369A260 260 0 0 1 780 818"
          fill="none"
          stroke="#000"
          strokeWidth="10"
        />
        <path d="M749 840L780 818" stroke="#000" strokeWidth="10" />
        <path d="M548 796H700L712 815H536Z M518 855H706L694 874H498Z" fill="#000" />
        <path
          d="M506 993C528 934 590 912 652 894C688 883 714 868 734 850"
          fill="none"
          stroke="#000"
          strokeWidth="11"
        />
        <circle cx="749" cy="840" r="31" fill="#000" />
        <circle cx="881" cy="611" r="36" fill="#000" />
        <circle cx="398" cy="757" r="36" fill="#000" />
        <circle cx="404" cy="486" r="36" fill="#000" />
      </mask>
      <mask id={out} maskUnits="userSpaceOnUse" x="0" y="0" width="1254" height="1254">
        <rect width="1254" height="1254" fill="#fff" />
        <g fill="#000">
          <path d="M493 433V301C493 262 524 231 563 231H680C711 231 735 246 748 268C722 312 686 330 640 353C580 383 520 402 493 433Z" />
          <path d="M302 517H461C463 576 498 620 556 648C592 666 618 678 626 691C590 701 556 724 525 753H302C272 753 247 728 247 698V572C247 542 272 517 302 517Z" />
          <path d="M765 544C776 529 792 519 812 519H952C982 519 1007 544 1007 574V698C1007 728 982 753 952 753H790C772 753 762 760 758 776C748 748 732 732 708 727C752 697 786 650 786 602C786 580 778 560 765 544Z" />
          <path d="M708 727C740 732 758 757 758 792V960C758 999 727 1030 688 1030H563C524 1030 493 999 493 960V938C500 896 532 856 576 818C616 783 664 746 708 727Z" />
          <path d="M748 270C753 302 745 342 712 380C662 437 565 478 538 555C533 570 529 583 527 595C512 574 504 550 504 524C505 468 543 433 598 402C658 368 718 336 748 270Z" />
        </g>
      </mask>
      <g mask={`url(#${out})`}>
        <path
          d="M478 831A230 230 0 0 1 492 417M735 369A260 260 0 0 1 780 818"
          fill="none"
          stroke="#8D8A84"
          strokeWidth="10"
        />
      </g>
      <g mask={`url(#${cut})`}>
        <path
          fill="#242424"
          d="M493 433V301C493 262 524 231 563 231H680C711 231 735 246 748 268C722 312 686 330 640 353C580 383 520 402 493 433Z"
        />
        <path
          fill="#8D8A84"
          d="M302 517H461C463 576 498 620 556 648C592 666 618 678 626 691C590 701 556 724 525 753H302C272 753 247 728 247 698V572C247 542 272 517 302 517Z"
        />
        <path
          fill="#C3A78E"
          d="M765 544C776 529 792 519 812 519H952C982 519 1007 544 1007 574V698C1007 728 982 753 952 753H790C772 753 762 760 758 776C748 748 732 732 708 727C752 697 786 650 786 602C786 580 778 560 765 544Z"
        />
        <path
          fill="#7A4F3A"
          d="M708 727C740 732 758 757 758 792V960C758 999 727 1030 688 1030H563C524 1030 493 999 493 960V938C500 896 532 856 576 818C616 783 664 746 708 727Z"
        />
      </g>
      <path
        fill="#C3A78E"
        d="M748 270C753 302 745 342 712 380C662 437 565 478 538 555C533 570 529 583 527 595C512 574 504 550 504 524C505 468 543 433 598 402C658 368 718 336 748 270Z"
      />
      <g fill="#8D8A84">
        <path d="M632 466C698 472 745 512 745 564C745 612 707 649 652 655C694 630 717 600 716 564C715 522 682 486 632 466Z" />
        <rect x="556" y="511" width="158" height="20" />
        <rect x="537" y="571" width="180" height="21" />
        <rect x="558" y="631" width="104" height="21" />
      </g>
      <path d="M786 611H850" stroke="#F3F0EA" strokeWidth="10" />
      <circle cx="809" cy="410" r="32" fill="#242424" />
      <circle cx="404" cy="486" r="29" fill="#8D8A84" />
      <circle cx="398" cy="757" r="28" fill="#7A4F3A" />
      <circle cx="881" cy="611" r="29" fill="#C3A78E" />
    </svg>
  );
}

const SIZES = {
  sm: { gap: 'gap-2', mark: 'size-8', text: 'text-[16px] leading-6' },
  md: { gap: 'gap-2', mark: 'size-9', text: 'text-[19px] leading-7' },
  lg: { gap: 'gap-3', mark: 'size-16', text: 'text-[24px] leading-8' },
  /** The photo panel of the public pages: larger on wide screens. */
  panel: {
    gap: 'gap-2 lg:gap-3',
    mark: 'size-10 lg:size-12',
    text: 'text-[21px] leading-7 lg:text-[26px] lg:leading-9',
  },
} as const;

/** The Resqyn mark and wordmark. `light` is for the charcoal surfaces. */
export function Logo({
  size = 'md',
  light = false,
  wordmark = true,
  className,
}: {
  size?: keyof typeof SIZES;
  light?: boolean;
  /** false shows the mark alone (icon rail, phone top bar). */
  wordmark?: boolean;
  className?: string;
}) {
  const style = SIZES[size];
  return (
    <span className={cn('inline-flex items-center', style.gap, className)}>
      {size === 'lg' && !light ? (
        <FullMark className={cn('shrink-0', style.mark)} />
      ) : (
        <SmallMark light={light} className={cn('shrink-0', style.mark)} />
      )}
      {wordmark ? (
        <span className={cn('font-semibold', light ? 'text-white' : 'text-ink', style.text)}>
          Resqyn
        </span>
      ) : null}
    </span>
  );
}
