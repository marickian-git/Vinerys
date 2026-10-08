'use client';

import { useState, useTransition } from 'react';
import toast from 'react-hot-toast';
import { updateTheme } from '@/utils/actions';
import { applyThemeLocally, resolveTheme, THEMES } from '@/utils/themes';

// Fiecare previzualizare e randată chiar cu tokenii temei ei (data-theme pe container)
function ThemePreview({ id }) {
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
          Ce bem diseară?
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-6 px-2.5 text-[10px] font-semibold leading-6"
            style={{ borderRadius: 'var(--r-pill)', background: 'var(--hero-primary)', color: 'var(--hero-on-primary)' }}
          >
            Deschide
          </span>
          <span className="h-2 w-2 rounded-full" style={{ background: 'var(--hero-accent)' }} />
          <span className="text-[10px]" style={{ color: 'var(--hero-muted)' }}>3 luni</span>
        </span>
      </div>
    </div>
  );
}

export default function ThemePicker({ initialTheme }) {
  const [theme, setTheme] = useState(resolveTheme(initialTheme));
  const [pending, startTransition] = useTransition();

  const choose = (id) => {
    if (id === theme) return;
    const previous = theme;
    setTheme(id);
    applyThemeLocally(id);
    startTransition(async () => {
      try {
        await updateTheme(id);
        toast.success(`Tema „${THEMES.find((t) => t.id === id).name}” e salvată`);
      } catch {
        setTheme(previous);
        applyThemeLocally(previous);
        toast.error('Nu s-a putut salva tema');
      }
    });
  };

  return (
    <div>
      <div role="radiogroup" aria-label="Tema aplicației" aria-busy={pending} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
              className="flex flex-col gap-2 rounded-xl p-1.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                border: selected ? '1.5px solid #c44569' : '1px solid rgba(196,69,105,0.15)',
                background: selected ? 'rgba(196,69,105,0.08)' : 'transparent',
                outlineColor: '#c44569',
              }}
            >
              <ThemePreview id={t.id} />
              <span className="px-1 pb-1">
                <span className="block text-[0.82rem] font-medium" style={{ color: 'rgba(245,230,232,0.9)' }}>
                  {t.name}{t.id === THEMES[0].id ? ' · implicită' : ''}
                </span>
                <span className="block text-[0.72rem] leading-snug" style={{ color: 'rgba(245,230,232,0.5)' }}>
                  {t.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[0.75rem] leading-relaxed" style={{ color: 'rgba(245,230,232,0.45)' }}>
        Tema se salvează pe cont și se aplică pe ecranele noi, pe măsură ce le refacem.
      </p>
    </div>
  );
}
