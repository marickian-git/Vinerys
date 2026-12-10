import { cx } from './cx';

// Ecranele de stare (404, eroare, offline) pe tokeni: un semn mare, titlu, explicație, acțiuni
import type { ReactNode } from 'react';

export interface StatusScreenProps {
  mark?: string;
  eyebrow?: string;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  tone?: 'accent' | 'urgent';
}

export default function StatusScreen({ mark, eyebrow, title, children, actions, tone = 'accent' }: StatusScreenProps) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg px-4 py-10 font-body text-fg">
      <div aria-hidden="true" className="pointer-events-none absolute top-[10%] left-1/2 h-[380px] w-[620px] -translate-x-1/2 rounded-full opacity-[var(--aura-o)] blur-[110px]" style={{ background: 'var(--aura)' }} />
      <div className="relative flex max-w-[520px] flex-col items-center gap-4 text-center">
        {mark && (
          <span aria-hidden="true" className={cx('font-display text-[120px] leading-none [font-weight:var(--display-weight)] opacity-40', tone === 'urgent' ? 'text-urgent' : 'text-accent')}>
            {mark}
          </span>
        )}
        {eyebrow && <p className={cx('text-xs font-semibold tracking-[0.16em] uppercase', tone === 'urgent' ? 'text-urgent' : 'text-accent')}>{eyebrow}</p>}
        <h1 className="font-display text-[34px] leading-tight [font-weight:var(--display-weight)]">{title}</h1>
        <div className="flex flex-col gap-3 text-[15px] text-muted">{children}</div>
        {actions && <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
