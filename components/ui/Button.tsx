import Link from 'next/link';
import { cx, focusRing } from './cx';

// Doar tokeni de temă (DESIGN-011): aceeași componentă arată corect în toate temele
const VARIANTS = {
  primary: 'bg-primary text-on-primary shadow-[var(--primary-glow)]',
  accent: 'bg-accent text-on-accent shadow-[var(--accent-glow)]',
  secondary: 'border border-border bg-surface text-fg [backdrop-filter:var(--blur)]',
  ghost: 'bg-transparent text-fg hover:bg-chip',
};

// Înălțimea minimă rămâne 44 px (țintă de atingere) și la mărimea „sm”
const SIZES = {
  sm: 'min-h-11 px-4 text-[13px]',
  md: 'min-h-12 px-5 text-[15px]',
  lg: 'min-h-14 px-7 text-base',
};

const ICON_SIZES = { sm: 'size-11', md: 'size-12', lg: 'size-14' };

import type { ReactNode } from 'react';

export interface ButtonProps {
  variant?: 'primary' | 'accent' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  /** Cu href devine un link (next/link) */
  href?: string;
  icon?: ReactNode;
  iconOnly?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
  /** Atributele HTML transmise mai departe (aria-*, onClick, type …) */
  [attribute: string]: any;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  href,
  icon,
  iconOnly = false,
  loading = false,
  fullWidth = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const classes = cx(
    'inline-flex items-center justify-center gap-2 rounded-pill font-body font-semibold transition',
    'disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]',
    focusRing,
    VARIANTS[variant],
    iconOnly ? ICON_SIZES[size] : SIZES[size],
    fullWidth ? 'w-full min-w-0 flex-1' : 'shrink-0',
    className,
  );

  const content = (
    <>
      {loading ? (
        <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : icon}
      {!iconOnly && children}
    </>
  );

  if (href) {
    return <Link href={href} className={classes} {...props}>{content}</Link>;
  }
  return (
    <button type="button" className={classes} {...props} disabled={loading || disabled} aria-busy={loading || undefined}>
      {content}
    </button>
  );
}
