'use client';

import { useId } from 'react';
import { cx, focusRing } from './cx';

// Câmp cu etichetă vizibilă, indiciu și eroare legate prin aria-describedby
import type { ReactNode } from 'react';

export interface TextFieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  multiline?: boolean;
  className?: string;
  inputClassName?: string;
  id?: string;
  /** input sau textarea (multiline): evenimentul are tipul comun al celor două */
  onChange?: React.ChangeEventHandler<HTMLInputElement & HTMLTextAreaElement>;
  onFocus?: React.FocusEventHandler<HTMLInputElement & HTMLTextAreaElement>;
  /** Atributele HTML transmise mai departe (aria-*, onClick, type …) */
  [attribute: string]: any;
}

export default function TextField({ label, hint, error, multiline = false, className, inputClassName, id, ...props }: TextFieldProps) {
  const autoId = useId();
  const fieldId = id || autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const Field = multiline ? 'textarea' : 'input';

  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      {label && <label htmlFor={fieldId} className="font-body text-[13px] font-semibold text-fg">{label}</label>}
      <Field
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        className={cx(
          'w-full rounded-control border bg-inset px-4 font-body text-[15px] text-fg placeholder:text-muted',
          multiline ? 'min-h-24 py-3' : 'min-h-12',
          error ? 'border-urgent' : 'border-[var(--field-border)]',
          focusRing,
          inputClassName,
        )}
        {...props}
      />
      {hint && !error && <p id={hintId} className="font-body text-xs text-muted">{hint}</p>}
      {error && <p id={errorId} className="font-body text-xs font-semibold text-urgent">{error}</p>}
    </div>
  );
}
