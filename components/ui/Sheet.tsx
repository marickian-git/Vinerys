'use client';

import { type ReactNode, useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Button from './Button';
import { cx } from './cx';

// Panou modal pe <dialog> nativ: focusul rămâne în panou, Escape închide, fundalul devine inert.
// Pe telefon urcă de jos; de la sm în sus apare în dreapta.
export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export default function Sheet({ open, onClose, title, description, children, footer, className }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const t = useTranslations('common');

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => { e.preventDefault(); onClose?.(); }}
      // Click pe fundal (în afara panoului) închide
      onClick={(e) => { if (e.target === ref.current) onClose?.(); }}
      className={cx(
        'fixed m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-hidden rounded-t-card border border-border p-0 text-fg',
        'sm:mt-0 sm:ml-auto sm:h-dvh sm:max-h-none sm:w-[420px] sm:rounded-none sm:rounded-l-card',
        'backdrop:bg-black/55 backdrop:backdrop-blur-[2px]',
        className,
      )}
      // Suprafața translucidă a temei peste fundalul opac, ca textul să rămână lizibil
      style={{ background: 'linear-gradient(var(--surface), var(--surface)), var(--bg)' }}
    >
      {open && (
        <div className="flex max-h-[88dvh] flex-col pb-[env(safe-area-inset-bottom,0px)] sm:h-full sm:max-h-none">
          <div aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-track sm:hidden" />
          <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 sm:pt-6">
            <div className="flex flex-col gap-1">
              <h2 id={titleId} className="font-display text-2xl leading-tight [font-weight:var(--display-weight)]">{title}</h2>
              {description && <p className="font-body text-sm text-muted">{description}</p>}
            </div>
            <Button variant="ghost" size="sm" iconOnly aria-label={t('close')} icon={<X size={20} />} onClick={onClose} className="-mr-2" />
          </header>
          <div className="flex-1 overflow-y-auto px-5 pb-5 font-body">{children}</div>
          {footer && <footer className="flex gap-2 border-t border-hairline px-5 py-4">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
