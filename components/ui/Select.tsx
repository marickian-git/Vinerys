'use client';

import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cx, focusRing } from './cx';

// <select> nativ pe tokeni: pe telefon deschide selectorul sistemului (accesibil, fără bibliotecă)
export interface SelectProps {
  label: string;
  hideLabel?: boolean;
  options: { value: string; label: string }[];
  className?: string;
  selectClassName?: string;
  id?: string;
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
  /** Atributele HTML transmise mai departe (aria-*, onClick, type …) */
  [attribute: string]: any;
}

export default function Select({ label, hideLabel = false, options, className, selectClassName, id, ...props }: SelectProps) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={fieldId} className={cx('font-body text-[13px] font-semibold text-fg', hideLabel && 'sr-only')}>
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={fieldId}
          className={cx(
            'min-h-11 w-full appearance-none rounded-control border border-[var(--field-border)] bg-inset py-2 pr-10 pl-4 font-body text-[14px] text-fg',
            // Lista nativă moștenește culorile temei (altfel e albă pe teme închise)
            '[color-scheme:var(--scheme)] [&>option]:bg-[var(--bg)] [&>option]:text-fg',
            focusRing,
            selectClassName,
          )}
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <ChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-muted" />
      </div>
    </div>
  );
}
