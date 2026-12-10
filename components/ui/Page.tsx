import { cx } from './cx';

const WIDTHS = { narrow: 'max-w-[820px]', wide: 'max-w-[1200px]' };

// Cadrul comun al ecranelor pe tokeni: aura temei, titlu + subtitlu, coloana de conținut
import type { ReactNode } from 'react';

export interface PageProps {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  width?: 'narrow' | 'wide';
  className?: string;
  children?: ReactNode;
}

export default function Page({ title, subtitle, action, width = 'narrow', className, children }: PageProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-bg font-body text-fg">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/3 h-[420px] w-[560px] rounded-full opacity-[var(--aura-o)] blur-[110px]" style={{ background: 'var(--aura)' }} />
      <div className={cx('relative mx-auto flex flex-col gap-5 px-4 pt-6 pb-10 sm:px-6 lg:px-8 lg:pt-9', WIDTHS[width], className)}>
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-[34px] leading-none [font-weight:var(--display-weight)] lg:text-[44px]">{title}</h1>
            {subtitle && <p className="max-w-[65ch] text-sm text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
        {children}
      </div>
    </div>
  );
}
