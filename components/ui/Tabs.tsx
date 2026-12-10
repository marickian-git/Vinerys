'use client';

import { useRef } from 'react';
import { cx, focusRing } from './cx';

// Comutator segmentat cu semantică de tab-uri (WAI-ARIA): săgețile mută selecția, Home/End sar la capete.
// options: [{ value, label, count? }]; panourile le randează cine folosește componenta.
export interface TabsProps {
  options: { value: string; label: string; count?: number }[];
  value: string;
  onChange: (value: string) => void;
  label: string;
  idPrefix?: string;
  className?: string;
}

export default function Tabs({ options, value, onChange, label, idPrefix = 'tab', className }: TabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (index: number) => {
    const next = (index + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const keys: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: options.length - 1 };
    if (e.key in keys) {
      e.preventDefault();
      move(keys[e.key]);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cx('grid gap-1 rounded-pill border border-border bg-surface p-1 [backdrop-filter:var(--blur)]', className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => { refs.current[index] = el; }}
            type="button"
            role="tab"
            id={`${idPrefix}-${option.value}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${option.value}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cx(
              'min-h-10 rounded-pill px-3 font-body text-[13px] transition',
              selected ? 'bg-chip font-bold text-fg' : 'font-medium text-muted hover:text-fg',
              focusRing,
            )}
          >
            {option.label}
            {option.count !== undefined && <span className="ml-1.5 opacity-70">{option.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
