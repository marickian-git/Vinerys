'use client';

import { useEffect, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Download, Map as MapIcon, Search, SlidersHorizontal } from 'lucide-react';
import Button from '@/components/ui/Button';
import Chip from '@/components/ui/Chip';
import Select from '@/components/ui/Select';
import Sheet from '@/components/ui/Sheet';
import TextField from '@/components/ui/TextField';
import { cx, focusRing } from '@/components/ui/cx';
import { appPath } from '@/utils/appPath';
import { SORTS, STATUSES, type typeBreakdown } from '@/utils/cellar';

/** Filtrele din URL (text; „” = nesetat) */
export type CellarFilters = Record<string, string>;

// Filtrele avansate stau în panou; în bară rămân căutarea, tipul și ordinea
const ADVANCED = ['status', 'country', 'zone', 'vintageMin', 'vintageMax', 'ratingMin', 'isFavorite'];
const DEFAULTS: Record<string, string> = { status: 'IN_CELLAR', sort: 'urgency' };

export default function CellarToolbar({ filters, types, countries, zones }: { filters: CellarFilters; types: ReturnType<typeof typeBreakdown>; countries: string[]; zones: (string | null)[] }) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(filters.search);
  const [sheet, setSheet] = useState<'filters' | 'export' | null>(null);
  const [draft, setDraft] = useState(filters);

  const navigate = (changes: Record<string, string>) => {
    const next = { ...filters, ...changes, page: '' };
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value && value !== DEFAULTS[key] && key !== 'pageSize') params.set(key, String(value));
    }
    const query = params.toString();
    startTransition(() => router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  };

  // Căutarea se aplică după o pauză scurtă de tastare
  useEffect(() => {
    if (search === filters.search) return undefined;
    const timer = setTimeout(() => navigate({ search }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const activeAdvanced = ADVANCED.filter((key) => filters[key] && filters[key] !== DEFAULTS[key]).length;
  const openFilters = () => {
    setDraft(filters);
    setSheet('filters');
  };
  const set = (key: string) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const target = event.target;
    setDraft((d) => ({ ...d, [key]: target.type === 'checkbox' ? ((target as HTMLInputElement).checked ? 'true' : '') : target.value }));
  };
  const exportUrl = (format: string, filter = 'all') => appPath(`/api/export?format=${format}&filter=${filter}`);

  return (
    <div className="flex flex-col gap-3" aria-busy={pending || undefined}>
      <div className="flex items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{t('cellar.search')}</span>
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('cellar.searchPlaceholder')}
            className={cx('min-h-11 w-full rounded-pill border border-[var(--field-border)] bg-inset pr-4 pl-11 font-body text-[14px] text-fg placeholder:text-muted', focusRing)}
          />
        </label>
        <Button variant="secondary" size="sm" icon={<SlidersHorizontal size={18} />} onClick={openFilters} aria-haspopup="dialog">
          {t('cellar.filters')}{activeAdvanced > 0 && <span className="rounded-pill bg-accent px-1.5 text-xs text-on-accent">{activeAdvanced}</span>}
        </Button>
        <Button variant="secondary" size="sm" iconOnly icon={<MapIcon size={18} />} aria-label={t('map.link')} href="/wines/map" />
        <Button variant="secondary" size="sm" iconOnly icon={<Download size={18} />} aria-label={t('cellar.export')} aria-haspopup="dialog" onClick={() => setSheet('export')} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label={t('cellar.type')} className="-mr-4 flex gap-2 overflow-x-auto pr-4 pb-1 sm:mr-0 sm:flex-wrap sm:pr-0">
          <Chip selected={!filters.type} onClick={() => navigate({ type: '' })}>{t('cellar.all')}</Chip>
          {types.map((type) => (
            <Chip
              key={type.id}
              selected={filters.type === type.id}
              count={type.bottles}
              onClick={() => navigate({ type: filters.type === type.id ? '' : type.id })}
              icon={<span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: type.color }} />}
            >
              {t(`wineTypePlural.${type.id}`)}
            </Chip>
          ))}
        </div>
        <Select
          label={t('cellar.sortLabel')}
          hideLabel
          value={filters.sort}
          onChange={(event) => navigate({ sort: event.target.value })}
          options={SORTS.map((sort) => ({ value: sort.id, label: t('cellar.sortOption', { sort: t(`sort.${sort.id}`) }) }))}
          className="w-full sm:w-auto"
        />
      </div>

      <Sheet
        open={sheet === 'filters'}
        onClose={() => setSheet(null)}
        title={t('cellar.filters')}
        footer={(
          <>
            <Button variant="ghost" fullWidth onClick={() => { setSheet(null); navigate(Object.fromEntries(ADVANCED.map((key) => [key, '']))); }}>{t('cellar.reset')}</Button>
            <Button fullWidth onClick={() => { setSheet(null); navigate(Object.fromEntries(ADVANCED.map((key) => [key, draft[key]]))); }}>{t('cellar.apply')}</Button>
          </>
        )}
      >
        <div className="flex flex-col gap-4">
          <Select label={t('cellar.status')} value={draft.status} onChange={set('status')} options={STATUSES.map((s) => ({ value: s.id, label: t(`wineStatus.${s.id}`) }))} />
          <Select label={t('cellar.zone')} value={draft.zone} onChange={set('zone')} options={[{ value: '', label: t('cellar.allZones') }, ...zones.flatMap((zone) => (zone ? [{ value: zone, label: zone }] : []))]} />
          <Select label={t('cellar.country')} value={draft.country} onChange={set('country')} options={[{ value: '', label: t('cellar.allCountries') }, ...countries.map((country) => ({ value: country, label: country }))]} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label={t('cellar.vintageFrom')} inputMode="numeric" value={draft.vintageMin} onChange={set('vintageMin')} placeholder="2015" />
            <TextField label={t('cellar.vintageTo')} inputMode="numeric" value={draft.vintageMax} onChange={set('vintageMax')} placeholder="2024" />
          </div>
          <Select
            label={t('cellar.ratingMin')}
            value={draft.ratingMin}
            onChange={set('ratingMin')}
            options={[{ value: '', label: t('cellar.ratingAny') }, ...[5, 4, 3, 2].map((n) => ({ value: String(n), label: t('cellar.ratingAtLeast', { stars: '★'.repeat(n) }) }))]}
          />
          <label className="flex min-h-11 items-center gap-3 font-body text-[15px]">
            <input type="checkbox" checked={draft.isFavorite === 'true'} onChange={set('isFavorite')} className="size-5 accent-[var(--accent)]" />
            {t('cellar.favoritesOnly')}
          </label>
        </div>
      </Sheet>

      <Sheet open={sheet === 'export'} onClose={() => setSheet(null)} title={t('cellar.exportTitle')} description={t('cellar.exportDescription')}>
        <div className="flex flex-col gap-2">
          {[
            ['csv', 'all', t('cellar.exportCsvAll')],
            ['csv', 'favorites', t('cellar.exportCsvFavorites')],
            ['pdf', 'all', t('cellar.exportPdfAll')],
            ['pdf', 'favorites', t('cellar.exportPdfFavorites')],
          ].map(([format, filter, label]) => (
            // <a> simplu, nu Link: URL-ul de API are deja basePath (appPath), iar CSV-ul vine ca atașament
            <a
              key={label}
              href={exportUrl(format, filter)}
              target={format === 'pdf' ? '_blank' : undefined}
              rel={format === 'pdf' ? 'noopener' : undefined}
              onClick={() => setSheet(null)}
              className={cx('flex min-h-12 items-center rounded-control border border-border bg-surface px-4 font-body text-[15px] font-semibold text-fg transition hover:bg-chip', focusRing)}
            >
              {label}
            </a>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
