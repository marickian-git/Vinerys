import Link from 'next/link';
import { ChevronLeft, ChevronRight, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import CellarList, { type CellarRow } from '@/components/cellar/CellarList';
import CellarToolbar from '@/components/cellar/CellarToolbar';
import FollowUpBanner from '@/components/wines/FollowUpBanner';
import SavedFilters from '@/components/wines/SavedFilters';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { getCellarOverview, getFollowUps, getSavedFilters, getWineCountries, getWines } from '@/utils/actions';
import { timeLeft, typeBreakdown, windowAxis } from '@/utils/cellar';
import { formatMoney } from '@/utils/currency';
import { getDisplayImageUrl } from '@/utils/mediaUrl';
import { wineColor } from '@/utils/wineColor';
import type { Translate } from '@/utils/translator';

type ListedWine = NonNullable<Awaited<ReturnType<typeof getWines>>['wines']>[number];

export async function generateMetadata() {
  const t = await getTranslations('cellar');
  return { title: t('metaTitle') };
}

// Datele unui rând, calculate pe server și deja traduse: clientul primește doar ce afișează
function present(wine: ListedWine, axis: ReturnType<typeof windowAxis>, now: Date, t: Translate): CellarRow {
  const left = timeLeft(wine, now);
  return {
    id: wine.id,
    name: wine.name,
    title: [wine.name, wine.vintage].filter(Boolean).join(' '),
    producer: wine.producer,
    origin: [wine.region, wine.country].filter(Boolean).join(', '),
    kind: [t(`wineType.${wine.type}`), wine.vintage].filter(Boolean).join(' · '),
    zone: wine.cellarLocation?.trim() || null,
    quantity: wine.quantity,
    status: wine.status,
    statusLabel: t(`wineStatus.${wine.status}`),
    isFavorite: wine.isFavorite,
    alcohol: wine.alcoholPercentage,
    // În moneda vinului (nu „€” fix)
    value: wine.estimatedValue ? formatMoney(wine.estimatedValue, wine.currency, { decimals: 0 }) : null,
    color: wineColor(wine, now.getFullYear()).hex,
    image: getDisplayImageUrl(wine.labelImageUrl || wine.bottleImageUrl, { width: 240 }),
    left: { label: t(`timeLeft.${left.message.key}`, left.message.values), tone: left.tone },
    urgencyLabel: t(`urgency.${left.urgency.message.key}`, left.urgency.message.values),
    window: Number.isInteger(wine.drinkUntil) ? [wine.drinkFrom, wine.drinkUntil].filter(Number.isInteger).join('–') : null,
    bar: axis.bar(wine),
    aromas: (wine.aromaProfile ?? []).filter(Boolean).slice(0, 6),
    pairings: (wine.foodPairing ?? []).filter(Boolean).slice(0, 4),
    temperature: wine.servingTemperature?.trim() || null,
  };
}

function TypeRing({ types, bottles }: { types: ReturnType<typeof typeBreakdown>; bottles: number }) {
  const t = useTranslations();
  const circumference = 2 * Math.PI * 44;
  const lengths = types.map((type) => (type.bottles / bottles) * circumference);
  const offsets = lengths.map((_, i) => lengths.slice(0, i).reduce((sum, length) => sum + length, 0));
  return (
    <Card as="section" aria-label={t('cellar.byType')} className="flex items-center gap-5 lg:hidden">
      <div className="relative size-28 shrink-0">
        <svg viewBox="0 0 112 112" aria-hidden="true" className="size-full">
          <circle cx="56" cy="56" r="44" fill="none" stroke="var(--track)" strokeWidth="13" />
          {types.map((type, i) => (
            <circle
              key={type.id} cx="56" cy="56" r="44" fill="none" stroke={type.color} strokeWidth="13"
              strokeDasharray={`${Math.max(lengths[i] - (types.length > 1 ? 3 : 0), 1).toFixed(1)} ${circumference.toFixed(1)}`}
              strokeDashoffset={(-offsets[i]).toFixed(1)} transform="rotate(-90 56 56)"
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[26px] leading-none [font-weight:var(--display-weight)]">{bottles}</span>
          <span className="text-[11px] text-muted">{t('cellar.bottlesWord')}</span>
        </div>
      </div>
      <ul className="flex flex-1 flex-col gap-1.5">
        {types.map((type) => (
          <li key={type.id} className="flex items-center gap-2 text-[13px]">
            <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: type.color }} />
            <span className="flex-1">{t(`wineTypePlural.${type.id}`)}</span>
            <span className="font-semibold">{type.bottles}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Pagination({ page, totalPages, searchParams }: { page: number; totalPages: number; searchParams: Record<string, string | undefined> }) {
  const t = useTranslations('cellar');
  if (totalPages <= 1) return null;
  const href = (target: number) => {
    const params = new URLSearchParams(Object.entries(searchParams).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
    params.set('page', String(target));
    return `/wines?${params.toString()}`;
  };
  const arrow = (target: number, disabled: boolean, label: string, Icon: LucideIcon) => disabled
    ? <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-pill text-muted opacity-40"><Icon size={18} /></span>
    : <Link href={href(target)} aria-label={label} className={cx('flex size-11 items-center justify-center rounded-pill border border-border bg-surface hover:bg-chip', focusRing)}><Icon size={18} /></Link>;
  return (
    <nav aria-label={t('pages')} className="mt-6 flex items-center justify-center gap-3 text-sm">
      {arrow(page - 1, page <= 1, t('prevPage'), ChevronLeft)}
      <span className="text-muted">{t('pageOf', { page, total: totalPages })}</span>
      {arrow(page + 1, page >= totalPages, t('nextPage'), ChevronRight)}
    </nav>
  );
}

export default async function WinesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const filters: Record<string, string> = {
    search: sp.search || '',
    type: sp.type || '',
    status: sp.status || 'IN_CELLAR',
    country: sp.country || '',
    zone: sp.zone || '',
    sort: sp.sort || 'urgency',
    page: sp.page || '1',
    pageSize: '48',
    vintageMin: sp.vintageMin || '',
    vintageMax: sp.vintageMax || '',
    ratingMin: sp.ratingMin || '',
    isFavorite: sp.isFavorite || '',
  };

  const [result, countries, overview, savedFilters, followUps] = await Promise.all([
    getWines(filters), getWineCountries(), getCellarOverview(), getSavedFilters(), getFollowUps(),
  ]);
  const now = new Date();
  const axis = windowAxis(result.wines, now);
  const t = await getTranslations();
  const wines = result.wines.map((wine) => present(wine, axis, now, t));
  const types = typeBreakdown(overview.wines);
  const hasFilters = ['search', 'type', 'country', 'zone', 'vintageMin', 'vintageMax', 'ratingMin', 'isFavorite'].some((key) => filters[key]) || filters.status !== 'IN_CELLAR';
  const summary = [
    t('cellar.summaryWines', { count: overview.wines.length }),
    t('cellar.summaryBottles', { count: overview.bottles }),
    overview.countries ? t('cellar.summaryCountries', { count: overview.countries }) : null,
    overview.value ? `~${formatMoney(overview.value, overview.currency, { decimals: 0 })}` : null,
  ].filter(Boolean).join(' · ');

  return (
    <div className="min-h-screen bg-bg font-body text-fg">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-4 pt-6 pb-10 sm:px-6 lg:px-8 lg:pt-9">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h1 className="font-display text-[30px] leading-tight [font-weight:var(--display-weight)] lg:text-[40px]">{t('cellar.title')}</h1>
            <p className="text-[13px] text-muted">{summary}</p>
          </div>
          {/* Pairing invers (#105): pornești de la mâncare și alegi din pivniță */}
          <Button variant="secondary" size="sm" href="/pairing" icon={<UtensilsCrossed size={16} aria-hidden="true" />}>{t('cellar.pairing')}</Button>
        </header>

        <FollowUpBanner items={followUps} />

        {types.length > 0 && <TypeRing types={types} bottles={overview.bottles} />}

        <CellarToolbar filters={filters} types={types} countries={countries} zones={overview.zones} />
        <SavedFilters initial={savedFilters} />

        <p className="text-xs text-muted" aria-live="polite">
          {t(filters.sort === 'urgency' ? 'cellar.countUrgent' : 'cellar.count', { count: result.total })}
        </p>

        {wines.length === 0 ? (
          <Card padding="lg" className="flex flex-col items-start gap-3">
            <h2 className="font-display text-2xl [font-weight:var(--display-weight)]">
              {hasFilters ? t('cellar.emptyFiltered') : t('cellar.empty')}
            </h2>
            <p className="text-[15px] text-muted">
              {hasFilters ? t('cellar.emptyFilteredHint') : t('cellar.emptyHint')}
            </p>
            {hasFilters ? <Button variant="secondary" href="/wines">{t('cellar.resetFilters')}</Button> : <Button href="/wines/add">{t('common.addBottle')}</Button>}
          </Card>
        ) : (
          <>
            <CellarList key={wines.map((wine) => wine.id).join()} wines={wines} axis={{ from: axis.from, to: axis.to, today: axis.today }} />
            <Pagination page={result.page} totalPages={result.totalPages} searchParams={sp} />
          </>
        )}
      </div>
    </div>
  );
}
