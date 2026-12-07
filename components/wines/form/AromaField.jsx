'use client';

import { useId, useState } from 'react';
import { X } from 'lucide-react';
import { cx, focusRing } from '@/components/ui/cx';

const SUGGESTIONS = [
  'cireșe', 'fructe roșii', 'fructe negre', 'zmeură', 'afine', 'prune', 'coacăze', 'citrice', 'mere', 'pere',
  'piersici', 'caise', 'ananas', 'lămâie', 'flori albe', 'trandafiri', 'violete', 'lavandă', 'vanilie', 'cedru',
  'stejar', 'tutun', 'cafea', 'ciocolată', 'piper negru', 'scorțișoară', 'cuișoare', 'mentă', 'eucalipt', 'pământ',
  'minerale', 'piatră', 'piele', 'gudron', 'trufe', 'miere', 'migdale', 'nuci', 'caramel', 'unt',
];

const chip = cx('inline-flex min-h-9 items-center gap-1 rounded-pill border px-3 text-[13px] font-semibold', focusRing);

// Aromele ca etichete: Enter sau virgulă adaugă, sugestiile apar sub câmp
export default function AromaField({ value, onChange }) {
  const id = useId();
  const [input, setInput] = useState('');
  const add = (aroma) => {
    const clean = aroma.trim().toLowerCase();
    if (clean && !value.includes(clean)) onChange([...value, clean]);
    setInput('');
  };
  const suggestions = (input ? SUGGESTIONS.filter((a) => a.includes(input.toLowerCase())) : SUGGESTIONS)
    .filter((a) => !value.includes(a))
    .slice(0, 8);

  return (
    <div className="flex flex-col gap-1.5 sm:col-span-2">
      <label htmlFor={id} className="font-body text-[13px] font-semibold text-fg">Profil aromatic</label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((aroma) => (
            <li key={aroma}>
              <span className={cx(chip, 'border-accent bg-chip pr-1')}>
                {aroma}
                <button type="button" aria-label={`Scoate ${aroma}`} onClick={() => onChange(value.filter((a) => a !== aroma))} className={cx('flex size-7 items-center justify-center rounded-pill text-muted hover:text-fg', focusRing)}>
                  <X size={14} aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id} value={input} onChange={(e) => setInput(e.target.value)}
        placeholder={value.length ? 'Adaugă aromă...' : 'ex. cireșe, vanilie...'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || (e.key === ',' && input.trim())) {
            e.preventDefault();
            add(input.replace(',', ''));
          }
        }}
        className={cx('min-h-12 w-full rounded-control border border-[var(--field-border)] bg-inset px-4 font-body text-[15px] text-fg placeholder:text-muted', focusRing)}
      />
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Sugestii de arome" role="group">
          {suggestions.map((aroma) => (
            <button key={aroma} type="button" onClick={() => add(aroma)} className={cx(chip, 'border-border bg-surface text-muted hover:bg-chip hover:text-fg')}>
              + {aroma}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
