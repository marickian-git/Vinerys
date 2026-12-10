'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { cx, focusRing } from '@/components/ui/cx';
import { deleteSavedFilter, getSavedFilters, saveFilter } from '@/utils/actions';

// Pagina Pivniței își pune singură valorile implicite; ele nu fac parte dintr-un filtru salvat
const IGNORED = ['page', 'pageSize'];

// CELLAR-009: filtrele salvate ca scurtături deasupra listei; filtrul curent se poate salva cu un nume
type SavedFilter = Awaited<ReturnType<typeof getSavedFilters>>[number];

export default function SavedFilters({ initial = [] }: { initial?: SavedFilter[] }) {
  const t = useTranslations('cellar');
  const tc = useTranslations('common');
  const params = useSearchParams();
  const [filters, setFilters] = useState(initial);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const current = Object.fromEntries([...params.entries()].filter(([key, value]) => value && !IGNORED.includes(key)));
  const hasActive = Object.keys(current).some((key) => key !== 'sort');

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await saveFilter(name, current);
    if (result?.error) return toast.error(result.error);
    const saved = result.filter;
    if (saved) setFilters((list) => [...list.filter((f) => f.id !== saved.id), saved]);
    setNaming(false);
    setName('');
    toast.success(t('filterSaved'));
  };

  const remove = async (id: string) => {
    await deleteSavedFilter(id);
    setFilters((list) => list.filter((f) => f.id !== id));
  };

  if (!filters.length && !hasActive) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label={t('savedFilters')} role="group">
      {filters.map((filter) => (
        <span key={filter.id} className="inline-flex min-h-9 items-center gap-1 rounded-pill border border-border bg-surface pl-3.5 pr-1 text-[13px] font-semibold">
          <Link href={`/wines?${new URLSearchParams(filter.params as Record<string, string>).toString()}`} className={cx('rounded-pill', focusRing)}>{filter.name}</Link>
          <button
            type="button" aria-label={t('deleteFilter', { name: filter.name })} onClick={() => remove(filter.id)}
            className={cx('flex size-7 items-center justify-center rounded-pill text-muted hover:bg-chip hover:text-fg', focusRing)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </span>
      ))}
      {hasActive && !naming && (
        <button
          type="button" onClick={() => setNaming(true)}
          className={cx('inline-flex min-h-9 items-center rounded-pill border border-dashed border-border px-3.5 text-[13px] font-semibold text-muted hover:text-fg', focusRing)}
        >
          {t('saveFilter')}
        </button>
      )}
      {naming && (
        <form onSubmit={save} className="flex items-center gap-2">
          <label htmlFor="saved-filter-name" className="sr-only">{t('filterName')}</label>
          <input
            id="saved-filter-name" autoFocus value={name} onChange={(e) => setName(e.target.value)}
            placeholder={t('filterNamePlaceholder')} maxLength={40}
            className={cx('min-h-11 w-56 rounded-control border border-[var(--field-border)] bg-inset px-3 text-[13px] text-fg placeholder:text-muted', focusRing)}
          />
          <Button type="submit" size="sm">{tc('save')}</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setNaming(false)}>{tc('cancel')}</Button>
        </form>
      )}
    </div>
  );
}
