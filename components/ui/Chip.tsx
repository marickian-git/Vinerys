import { cx, focusRing } from './cx';

// Chip de filtru: cu onClick devine buton comutabil (aria-pressed); fără onClick e doar o etichetă
import type { ReactNode } from 'react';

export interface ChipProps {
  selected?: boolean;
  count?: number;
  icon?: ReactNode;
  onClick?: () => void;
  className?: string;
  children?: ReactNode;
  /** Atributele HTML transmise mai departe (aria-*, onClick, type …) */
  [attribute: string]: any;
}

export default function Chip({ selected = false, count, icon, onClick, className, children, ...props }: ChipProps) {
  const classes = cx(
    'inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-pill border px-3.5 font-body text-[13px] font-semibold transition',
    selected
      ? 'border-accent bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-fg'
      : 'border-border bg-surface text-fg',
    className,
  );
  const content = (
    <>
      {icon}
      {children}
      {count !== undefined && <span className="text-muted">{count}</span>}
    </>
  );

  if (!onClick) return <span className={classes} {...props}>{content}</span>;
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className={cx(classes, 'min-h-11 sm:min-h-9', focusRing)} {...props}>
      {content}
    </button>
  );
}
