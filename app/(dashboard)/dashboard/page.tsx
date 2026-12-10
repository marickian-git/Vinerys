import Link from 'next/link';
import { ArrowRight, BarChart3 } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import Recommendation from '@/components/home/Recommendation';
import { getLocale, getTranslations } from 'next-intl/server';
import { useTranslations } from 'next-intl';
import { getHomeWines } from '@/utils/actions';
import { formatMoney } from '@/utils/currency';
import { buildHome, greeting } from '@/utils/home';

type Home = ReturnType<typeof buildHome>;

export async function generateMetadata() {
  const t = await getTranslations('home');
  return { title: t('metaTitle') };
}


function SectionTitle({ children, href, linkText }: { children: React.ReactNode; href?: string; linkText?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{children}</h2>
      {href && (
        <Link href={href} className={cx('rounded-control py-2 text-[13px] font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>
          {linkText}
        </Link>
      )}
    </div>
  );
}

function Kpis({ kpis, currency }: { kpis: Home['kpis']; currency: string }) {
  const t = useTranslations('home');
  const tiles = [
    { value: kpis.bottles, label: t('kpiBottles', { wines: kpis.wines }) },
    { value: kpis.soonBottles, label: t('kpiSoon', { year: kpis.soonUntil }), tone: true },
    { value: kpis.value === null ? '—' : `~${formatMoney(kpis.value, currency, { decimals: 0 })}`, label: t('kpiValue') },
    { value: kpis.countries, label: t('kpiCountries', { count: kpis.countries }) },
  ];
  return (
    <section aria-label={t('kpisLabel')} className="grid grid-cols-2 gap-3">
      {tiles.map((tile, i) => (
        <div
          key={tile.label}
          className="flex min-h-[104px] flex-col justify-between gap-2 rounded-card border border-border p-4 [backdrop-filter:var(--blur)]"
          style={{ background: `var(--kpi-${i + 1}-bg)`, color: `var(--kpi-${i + 1}-fg)` }}
        >
          <span className="font-display text-[34px] leading-none [font-weight:var(--display-weight)]" style={tile.tone ? { color: 'var(--kpi-2-tone)' } : undefined}>
            {tile.value}
          </span>
          <span className="text-[13px] leading-snug">{tile.label}</span>
        </div>
      ))}
    </section>
  );
}

function Soon({ soon, count }: { soon: Home['soon']; count: number }) {
  const t = useTranslations();
  return (
    <section aria-labelledby="soon-title" className="flex min-w-0 flex-col gap-2.5">
      <SectionTitle href="/wines" linkText={t('home.soonAll')}>
        <span id="soon-title">{t('home.soonTitle')}</span>{count > 0 && <span className="ml-2 font-body text-sm text-muted">{count}</span>}
      </SectionTitle>
      {soon.length === 0 ? (
        <Card padding="md" className="text-sm text-muted">{t('home.soonEmpty')}</Card>
      ) : (
        <ul className="-mr-4 flex snap-x gap-2.5 overflow-x-auto pr-4 pb-1 lg:mr-0 lg:flex-col lg:overflow-visible lg:pr-0">
          {soon.map((wine) => (
            <li key={wine.id} className="w-[220px] shrink-0 snap-start lg:w-auto">
              <Link
                href={`/wines/${wine.id}`}
                className={cx('flex h-full items-center gap-3 rounded-card border border-border bg-surface px-3.5 py-3 transition hover:bg-chip [backdrop-filter:var(--blur)]', focusRing)}
              >
                <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: wine.color.hex, boxShadow: `0 0 12px ${wine.color.hex}` }} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-semibold">{wine.title}</span>
                  <span className="truncate text-xs text-muted">{wine.meta || t(`wineColor.${wine.color.key}`)}</span>
                  <span className={cx('text-xs font-semibold', wine.urgency.tone === 'urgent' ? 'text-urgent' : 'text-accent')}>{t(`urgency.${wine.urgency.message.key}`, wine.urgency.message.values)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Portrait({ strip, until }: { strip: Home['strip']; until: number }) {
  const t = useTranslations('home');
  const bottles = strip.length;
  if (strip.length === 0) return null;
  return (
    <Card as="section" aria-labelledby="portrait-title" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="portrait-title" className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{t('portraitTitle')}</h2>
        <p className="text-[13px] text-muted">{t('portraitHint', { bottles })}</p>
      </div>
      <div role="img" aria-label={t('portraitAlt', { year: until })} className="flex h-28 items-end gap-[3px]">
        {strip.map((bar) => (
          <span key={bar.key} title={bar.title} className="min-w-[3px] flex-1 rounded-t-[3px]" style={{ height: `${Math.round(bar.height * 100)}%`, background: bar.color }} />
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted">
        <span>{t('portraitNow')}</span>
        <span>{t('portraitLater', { year: until })}</span>
      </div>
    </Card>
  );
}

function Zones({ zones, bottles }: { zones: Home['zones']; bottles: number }) {
  const t = useTranslations('home');
  if (zones.length === 0) return null;
  return (
    <Card as="section" aria-labelledby="zones-title" className="flex min-w-0 flex-col gap-3">
      <h2 id="zones-title" className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{t('zones')}</h2>
      <ul className="flex flex-col gap-2.5">
        {zones.slice(0, 6).map((zone) => (
          <li key={zone.label} className="flex flex-col gap-1">
            <span className="flex justify-between text-[13px]">
              <span className="truncate">{zone.label}</span>
              <span className="text-muted">{zone.bottles}</span>
            </span>
            <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-pill bg-track">
              <span className="block h-full rounded-pill bg-accent" style={{ width: `${Math.max(4, Math.round((zone.bottles / bottles) * 100))}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function EmptyCellar() {
  const t = useTranslations();
  return (
    <Card variant="hero" padding="lg" className="flex flex-col items-start gap-3">
      <Badge>{t('home.emptyBadge')}</Badge>
      <h2 className="font-display text-[28px] leading-tight [font-weight:var(--display-weight)]">{t('home.emptyTitle')}</h2>
      <p className="max-w-prose text-[15px] text-muted">{t('home.emptyText')}</p>
      <Button href="/wines/add">{t('common.addBottle')}</Button>
    </Card>
  );
}

export default async function HomePage() {
  const { wines, cellarName, value, currency } = await getHomeWines();
  const home = buildHome(wines);
  // Valoarea vine convertită în moneda utilizatorului; buildHome ar aduna monede diferite
  home.kpis.value = value;
  const t = await getTranslations('home');
  const locale = await getLocale();
  const hello = greeting(new Date(), 'Europe/Bucharest', locale);
  const kicker = t('kicker', { weekday: hello.weekday, moment: t(`moment.${hello.moment}`) });

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg font-body text-fg">
      <div aria-hidden="true" className="pointer-events-none absolute top-[-120px] left-[30%] size-[520px] rounded-full blur-[110px]" style={{ background: 'var(--aura)', opacity: 'var(--aura-o)' }} />
      <div aria-hidden="true" className="pointer-events-none absolute right-[-160px] bottom-[-160px] size-[460px] rounded-full blur-[110px]" style={{ background: 'var(--aura-2)', opacity: 'var(--aura-2-o)' }} />

      <div className="relative mx-auto flex max-w-[1180px] flex-col gap-5 px-4 pt-6 pb-10 sm:px-6 lg:gap-6 lg:px-8 lg:pt-9">
        <header className="flex flex-col gap-0.5">
          <span className="text-[13px] text-muted">{[kicker, cellarName].filter(Boolean).join(' · ')}</span>
          <h1 className="font-display text-[34px] leading-[1.05] [font-weight:var(--display-weight)] lg:text-5xl">{hello.evening ? t('titleEvening') : t('titleDay')}</h1>
        </header>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-5">
          {home.suggestions.length ? <Recommendation suggestions={home.suggestions} /> : <EmptyCellar />}
          <div className="flex flex-col gap-3">
            <Kpis kpis={home.kpis} currency={currency} />
            <Link
              href="/stats"
              className={cx('flex items-center gap-3 rounded-card border border-border bg-surface px-4 py-3.5 transition hover:bg-chip [backdrop-filter:var(--blur)]', focusRing)}
            >
              <BarChart3 size={20} aria-hidden="true" className="text-accent" />
              <span className="flex flex-1 flex-col">
                <span className="text-sm font-semibold">{t('statsTitle')}</span>
                <span className="text-xs text-muted">{t('statsHint')}</span>
              </span>
              <ArrowRight size={18} aria-hidden="true" className="text-muted" />
            </Link>
          </div>
        </div>

        {home.suggestions.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)] lg:items-start lg:gap-5">
            <Soon soon={home.soon} count={home.soonCount} />
            <Portrait strip={home.strip} until={home.stripUntil} />
            <Zones zones={home.zones} bottles={home.kpis.bottles} />
          </div>
        )}
      </div>
    </div>
  );
}
