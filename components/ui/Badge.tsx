import { cx } from './cx';

const TONES: Record<string, string> = {
  neutral: 'bg-chip text-fg',
  accent: 'bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] text-fg',
  // Textul rămâne în culoarea textului: portocaliul pe cardul principal (bordo în E) nu atinge AA; urgența o dă punctul
  urgent: 'bg-[color-mix(in_srgb,var(--urgent)_16%,transparent)] text-fg',
  primary: 'bg-primary text-on-primary',
};

const DOTS: Record<string, string> = { neutral: 'bg-muted', accent: 'bg-accent', urgent: 'bg-urgent', primary: 'bg-on-primary' };

import type { ReactNode } from 'react';

export interface BadgeProps {
  tone?: string;
  dot?: boolean;
  className?: string;
  children?: ReactNode;
  /** Atributele HTML transmise mai departe (aria-*, onClick, type …) */
  [attribute: string]: any;
}

export default function Badge({ tone = 'neutral', dot = false, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-2.5 py-1 font-body text-xs font-semibold', TONES[tone], className)}
      {...props}
    >
      {dot && <span aria-hidden="true" className={cx('size-1.5 rounded-full', DOTS[tone])} />}
      {children}
    </span>
  );
}
