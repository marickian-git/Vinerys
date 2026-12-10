import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Star } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import { cx, focusRing } from '@/components/ui/cx';
import BarList from '@/components/stats/BarList';
import MonthlyChart from '@/components/stats/MonthlyChart';
import { getAdvancedStats, getDashboardStats, getProfile, getWines } from '@/utils/actions';
import { TYPE_BY_ID } from '@/utils/cellar';
import { formatMoney } from '@/utils/currency';
import { wineColor } from '@/utils/wineColor';

export async function generateMetadata() {
  const t = await getTranslations('stats');
  return { title: t('metaTitle') };
}

const wineLink = cx('min-w-0 flex-1 truncate rounded-control font-semibold hover:text-[var(--link-hover)]', focusRing);

async function Section({ title, aside, href, className, children }: { title: string; aside?: string | null; href?: string; className?: string; children?: React.ReactNode }) {
  const t = await getTranslations('stats');
  return (
    <Card as="section" className={cx('flex flex-col gap-4', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{title}</h2>
        {href ? (
          <Link href={href} className={cx('rounded-control text-[13px] font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>{aside ?? t('seeAll')}</Link>
        ) : aside && <span className="text-[13px] text-muted">{aside}</span>}
      </div>
      {children}
    </Card>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted">{children}</p>;

function WineRow({ wine, children, year }: { wine: Parameters<typeof wineColor>[0] & { id: string; name: string; vintage?: number | null }; children?: React.ReactNode; year: number }) {
  return (
    <li className="flex min-h-11 items-center gap-3 text-sm">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: wineColor(wine, year).hex }} />
      <Link href={`/wines/${wine.id}`} className={wineLink}>{wine.name}{wine.vintage ? ` ${wine.vintage}` : ''}</Link>
      {children}
    </li>
  );
}

// Statisticile colecției (fostul dashboard, REFACTOR-002 #73) pe tokeni
export default async function StatsPage() {
  // Valorile implicite (pivniță goală sau eroare) au forma rezultatelor reale
  let stats = { totalBottles: 0, totalValue: 0, totalWines: 0, byType: {}, byStatus: {} } as Awaited<ReturnType<typeof getDashboardStats>>;
  let recentWines: NonNullable<Awaited<ReturnType<typeof getWines>>['wines']> = [];
  let advanced = { topWines: [], byCountry: {}, monthlyData: [], priceStats: { avg: 0, max: 0, min: 0, mostExpensive: null }, nearMaturity: [], overdueWines: [] } as unknown as Awaited<ReturnType<typeof getAdvancedStats>>;
  let cellarName = null;

  try {
    const [s, winesResult, adv, profile] = await Promise.all([
      getDashboardStats(),
      getWines({ sort: 'newest', pageSize: '5', page: '1', status: 'all' }),
      getAdvancedStats(),
      getProfile(),
    ]);
    stats = s;
    recentWines = winesResult.wines ?? [];
    advanced = adv;
    cellarName = profile?.cellarName ?? null;
  } catch { }

  const t = await getTranslations('stats');
  const tr = await getTranslations();
  const locale = await getLocale();
  const typeLabel = (type: string, form = 'wineType') => (TYPE_BY_ID[type] ? tr(`${form}.${type}`) : type);
  const statusLabel = (status: string) => (tr.has(`wineStatus.${status}`) ? tr(`wineStatus.${status}`) : status);
  const months = advanced.monthlyData.map((m) => ({ ...m, label: m.date ? new Date(m.date).toLocaleDateString(locale, { month: 'short', year: '2-digit' }) : m.label }));
  const year = new Date().getFullYear();
  const countries = Object.entries(advanced.byCountry).sort((a, b) => b[1] - a[1]);
  const topType = Object.entries(stats.byType).sort((a, b) => b[1] - a[1])[0];
  const overdue = advanced.overdueWines ?? [];
  const readyNow = (advanced.nearMaturity ?? []).filter((w) => w.readyYear <= year && (!w.drinkUntil || w.drinkUntil >= year));
  const soon = (advanced.nearMaturity ?? []).filter((w) => w.readyYear > year && w.readyYear - year <= 3);
  const { priceStats } = advanced;

  const kpis = [
    { id: 'bottles', value: stats.totalBottles, label: t('kpi.bottles'), sub: t('kpi.bottlesSub', { count: stats.byStatus?.IN_CELLAR ?? 0 }) },
    { id: 'wines', value: stats.totalWines, label: t('kpi.wines'), sub: topType ? t('kpi.winesSub', { type: typeLabel(topType[0]).toLowerCase() }) : null },
    { id: 'value', value: stats.totalValue > 0 ? formatMoney(stats.totalValue, stats.currency, { decimals: 0 }) : '—', label: t('kpi.value'), sub: priceStats.avg > 0 ? t('kpi.valueSub', { amount: formatMoney(priceStats.avg, priceStats.currency, { decimals: 0 }) }) : null },
    { id: 'countries', value: countries.length, label: t('kpi.countries'), sub: t('kpi.countriesSub', { count: Object.keys(stats.byType).length }) },
  ];

  return (
    <Page title={t('title')} subtitle={cellarName ? t('subtitle', { name: cellarName }) : t('subtitleDefault')} width="wide">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi, i) => (
          <div
            key={kpi.id}
            className="flex min-h-[112px] flex-col justify-between gap-2 rounded-card border border-border p-4 [backdrop-filter:var(--blur)]"
            style={{ background: `var(--kpi-${i + 1}-bg)`, color: `var(--kpi-${i + 1}-fg)` }}
          >
            <dt className="text-[13px] font-semibold opacity-80">{kpi.label}</dt>
            <dd className="flex flex-col gap-1">
              <span data-testid={`stats-${kpi.id}`} className="font-display text-[32px] leading-none [font-weight:var(--display-weight)]">{kpi.value}</span>
              {kpi.sub && <span className="text-xs opacity-75">{kpi.sub}</span>}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={t('byType')} href="/wines">
          {Object.keys(stats.byType).length === 0 ? <Empty>{t('empty')}</Empty> : (
            <BarList
              label={t('byTypeList')}
              items={Object.entries(stats.byType).sort((a, b) => b[1] - a[1]).map(([type, count]) => ({
                key: type, label: typeLabel(type, 'wineTypePlural'), value: count, color: TYPE_BY_ID[type]?.color,
              }))}
            />
          )}
        </Section>

        <Section title={t('status')}>
          {Object.keys(stats.byStatus).length === 0 ? <Empty>{t('empty')}</Empty> : (
            <BarList
              label={t('byStatusList')}
              items={Object.entries(stats.byStatus).sort((a, b) => b[1] - a[1]).map(([status, count]) => ({
                key: status, label: statusLabel(status), value: count,
              }))}
            />
          )}
        </Section>

        <Section title={t('purchases')}>
          {months.every((m) => m.count === 0) ? <Empty>{t('noPurchases')}</Empty> : <MonthlyChart months={months} />}
        </Section>

        <Section title={t('countries')} aside={countries.length ? t('countriesCount', { count: countries.length }) : null}>
          {countries.length === 0 ? <Empty>{t('noCountries')}</Empty> : (
            <BarList label={t('byCountryList')} items={countries.slice(0, 6).map(([country, count]) => ({ key: country, label: country, value: count }))} />
          )}
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Section title={t('top')}>
          {advanced.topWines.length === 0 ? <Empty>{t('noTop')}</Empty> : (
            <ol className="flex flex-col">
              {advanced.topWines.map((wine) => (
                <WineRow key={wine.id} wine={wine} year={year}>
                  <span className="flex shrink-0 items-center gap-1 text-xs text-muted" title={wine.rating ? t(`stars.${wine.rating}`) : undefined}>
                    <Star size={13} aria-hidden="true" className="fill-current text-accent" />{wine.rating}
                  </span>
                </WineRow>
              ))}
            </ol>
          )}
        </Section>

        <Section title={t('prices')}>
          {priceStats.avg === 0 ? <Empty>{t('noPrices')}</Empty> : (
            <>
              <dl className="grid grid-cols-2 gap-2">
                {([
                  [t('avg'), priceStats.avg],
                  [t('max'), priceStats.max],
                  [t('min'), priceStats.min],
                  [t('total'), stats.totalValue, stats.currency],
                ] as [string, number, string?][]).map(([label, amount, currency]) => (
                  <Card key={label} variant="inset" padding="sm">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="text-base font-semibold">{formatMoney(amount, currency ?? priceStats.currency, { decimals: 0 })}</dd>
                  </Card>
                ))}
              </dl>
              {priceStats.mostExpensive && (
                <p className="text-sm text-muted">
                  {t('mostExpensive')}{' '}
                  <Link href={`/wines/${priceStats.mostExpensive.id}`} className={cx('rounded-control font-semibold text-fg hover:text-[var(--link-hover)]', focusRing)}>{priceStats.mostExpensive.name}</Link>
                  {' · '}{formatMoney(priceStats.mostExpensive.purchasePrice, priceStats.currency)}
                </p>
              )}
            </>
          )}
        </Section>

        <Section title={t('maturity')} href="/planner" aside={t('planner')}>
          {overdue.length + readyNow.length + soon.length === 0 ? <Empty>{t('noMaturity')}</Empty> : (
            <ul className="flex flex-col">
              {overdue.map((wine) => (
                <WineRow key={wine.id} wine={wine} year={year}><Badge tone="urgent" dot>{t('overdue', { year: wine.pastYear })}</Badge></WineRow>
              ))}
              {readyNow.map((wine) => (
                <WineRow key={wine.id} wine={wine} year={year}><Badge tone="accent" dot>{t('peak')}</Badge></WineRow>
              ))}
              {soon.map((wine) => (
                <WineRow key={wine.id} wine={wine} year={year}><Badge dot>{t('from', { year: wine.readyYear })}</Badge></WineRow>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section title={t('recent')} href="/wines?sort=newest&status=all">
        {recentWines.length === 0 ? <Empty>{t('noRecent')}</Empty> : (
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {recentWines.map((wine) => (
              <WineRow key={wine.id} wine={wine} year={year}>
                <span className="shrink-0 text-xs text-muted">{[wine.type && typeLabel(wine.type), wine.country].filter(Boolean).join(' · ')}</span>
              </WineRow>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  );
}
