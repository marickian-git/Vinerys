'use client';

import { useState, useTransition } from 'react';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import { cx, focusRing } from '@/components/ui/cx';
import { updateTheme } from '@/utils/actions';
import { applyThemeLocally, resolveTheme, THEMES } from '@/utils/themes';

// Fiecare previzualizare e randată chiar cu tokenii temei ei (data-theme pe container)
function ThemePreview({ id }: { id: string }) {
  const t = useTranslations('settings.theme');
  return (
    <div
      data-theme={id}
      aria-hidden="true"
      className="relative h-28 overflow-hidden bg-bg p-2.5 text-fg font-body"
      style={{ borderRadius: 'var(--r-sm)' }}
    >
      <div
        className="absolute -right-6 -top-8 h-24 w-24 rounded-full"
        style={{ background: 'var(--aura)', opacity: 'var(--aura-o)', filter: 'blur(18px)' }}
      />
      <div
        className="relative flex h-full flex-col justify-between p-2.5"
        style={{
          borderRadius: 'var(--r-sm)',
          background: 'var(--hero-bg)',
          color: 'var(--hero-fg)',
          border: '1px solid var(--hero-border)',
          backdropFilter: 'var(--blur)',
          WebkitBackdropFilter: 'var(--blur)',
        }}
      >
        <span className="font-display text-[17px] leading-none" style={{ fontWeight: 'var(--display-weight)' }}>
          {t('previewTitle')}
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-6 px-2.5 text-[10px] font-semibold leading-6"
            style={{ borderRadius: 'var(--r-pill)', background: 'var(--hero-primary)', color: 'var(--hero-on-primary)' }}
          >
            {t('previewOpen')}
          </span>
          <span className="h-2 w-2 rounded-full" style={{ background: 'var(--hero-accent)' }} />
          <span className="text-[10px]" style={{ color: 'var(--hero-muted)' }}>{t('previewMonths')}</span>
        </span>
      </div>
    </div>
  );
}

export default function ThemePicker({ initialTheme }: { initialTheme?: string | null }) {
  const [theme, setTheme] = useState(resolveTheme(initialTheme));
  const [pending, startTransition] = useTransition();
  const tt = useTranslations('settings.theme');

  const choose = (id: string) => {
    if (id === theme) return;
    const previous = theme;
    setTheme(id);
    applyThemeLocally(id);
    startTransition(async () => {
      try {
        await updateTheme(id);
        toast.success(tt('saved', { name: tt(`names.${id}`) }));
      } catch {
        setTheme(previous);
        applyThemeLocally(previous);
        toast.error(tt('error'));
      }
    });
  };

  return (
    <div>
      <div role="radiogroup" aria-label={tt('group')} aria-busy={pending} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {THEMES.map((t) => {
          const selected = t.id === theme;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={selected}
              data-theme-option={t.id}
              onClick={() => choose(t.id)}
              className={cx(
                'flex flex-col gap-2 rounded-control border p-1.5 text-left transition',
                selected ? 'border-accent bg-chip' : 'border-border hover:bg-chip',
                focusRing,
              )}
            >
              <ThemePreview id={t.id} />
              <span className="px-1 pb-1">
                <span className="block text-[13px] font-semibold text-fg">
                  {tt(`names.${t.id}`)}{t.id === THEMES[0].id ? tt('default') : ''}
                </span>
                <span className="block text-xs leading-snug text-muted">
                  {tt(`descriptions.${t.id}`)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">
        {tt('hint')}
      </p>
    </div>
  );
}
