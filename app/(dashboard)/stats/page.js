import Link from 'next/link';
import { Star } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import { cx, focusRing } from '@/components/ui/cx';
import BarList from '@/components/stats/BarList';
import MonthlyChart from '@/components/stats/MonthlyChart';
import { getAdvancedStats, getDashboardStats, getProfile, getWines } from '@/utils/actions';
import { STATUSES, TYPE_BY_ID } from '@/utils/cellar';
import { formatMoney } from '@/utils/currency';
import { wineColor } from '@/utils/wineColor';

export const metadata = { title: 'Statistici — Vinerys' };

const STATUS_LABEL = Object.fromEntries(STATUSES.map((status) => [status.id, status.label]));
const STAR_LABELS = { 5: 'Excepțional', 4: 'Excelent', 3: 'Bun', 2: 'Decent', 1: 'Slab' };
const wineLink = cx('min-w-0 flex-1 truncate rounded-control font-semibold hover:text-[var(--link-hover)]', focusRing);

function Section({ title, aside, href, className, children }) {
  return (
    <Card as="section" className={cx('flex flex-col gap-4', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{title}</h2>
        {href ? (
          <Link href={href} className={cx('rounded-control text-[13px] font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>{aside ?? 'Vezi tot'}</Link>
        ) : aside && <span className="text-[13px] text-muted">{aside}</span>}
      </div>
      {children}
    </Card>
  );
}

const Empty = ({ children }) => <p className="text-sm text-muted">{children}</p>;

function WineRow({ wine, children, year }) {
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
  let stats = { totalBottles: 0, totalValue: 0, totalWines: 0, byType: {}, byStatus: {} };
  let recentWines = [];
  let advanced = { topWines: [], byCountry: {}, monthlyData: [], priceStats: { avg: 0, max: 0, min: 0, mostExpensive: null }, nearMaturity: [], overdueWines: [] };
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

  const year = new Date().getFullYear();
  const countries = Object.entries(advanced.byCountry).sort((a, b) => b[1] - a[1]);
  const topType = Object.entries(stats.byType).sort((a, b) => b[1] - a[1])[0];
  const overdue = advanced.overdueWines ?? [];
  const readyNow = (advanced.nearMaturity ?? []).filter((w) => w.readyYear <= year && (!w.drinkUntil || w.drinkUntil >= year));
  const soon = (advanced.nearMaturity ?? []).filter((w) => w.readyYear > year && w.readyYear - year <= 3);
  const { priceStats } = advanced;

  const kpis = [
    { id: 'bottles', value: stats.totalBottles, label: 'Sticle în pivniță', sub: `${stats.byStatus?.IN_CELLAR ?? 0} vinuri în pivniță` },
    { id: 'wines', value: stats.totalWines, label: 'Vinuri unice', sub: topType ? `Majoritar ${TYPE_BY_ID[topType[0]]?.label.toLowerCase() ?? topType[0]}` : null },
    { id: 'value', value: stats.totalValue > 0 ? formatMoney(stats.totalValue, stats.currency, { decimals: 0 }) : '—', label: 'Valoare colecție', sub: priceStats.avg > 0 ? `Media ${formatMoney(priceStats.avg, priceStats.currency, { decimals: 0 })}` : null },
    { id: 'countries', value: countries.length, label: 'Țări reprezentate', sub: `${Object.keys(stats.byType).length} tipuri de vin` },
  ];

  return (
    <Page title="Statistici" subtitle={cellarName ? `${cellarName}: colecția în cifre` : 'Colecția ta în cifre'} width="wide">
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
        <Section title="După tip" href="/wines">
          {Object.keys(stats.byType).length === 0 ? <Empty>Nicio dată încă.</Empty> : (
            <BarList
              label="Vinuri după tip"
              items={Object.entries(stats.byType).sort((a, b) => b[1] - a[1]).map(([type, count]) => ({
                key: type, label: TYPE_BY_ID[type]?.plural ?? type, value: count, color: TYPE_BY_ID[type]?.color,
              }))}
            />
          )}
        </Section>

        <Section title="Status">
          {Object.keys(stats.byStatus).length === 0 ? <Empty>Nicio dată încă.</Empty> : (
            <BarList
              label="Vinuri după status"
              items={Object.entries(stats.byStatus).sort((a, b) => b[1] - a[1]).map(([status, count]) => ({
                key: status, label: STATUS_LABEL[status] ?? status, value: count,
              }))}
            />
          )}
        </Section>

        <Section title="Achiziții pe 12 luni">
          {advanced.monthlyData.every((m) => m.count === 0) ? <Empty>Nicio achiziție cu dată înregistrată.</Empty> : <MonthlyChart months={advanced.monthlyData} />}
        </Section>

        <Section title="Țări" aside={countries.length ? `${countries.length} ${countries.length === 1 ? 'țară' : 'țări'}` : null}>
          {countries.length === 0 ? <Empty>Nicio țară completată încă.</Empty> : (
            <BarList label="Vinuri după țară" items={countries.slice(0, 6).map(([country, count]) => ({ key: country, label: country, value: count }))} />
          )}
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Section title="Top 5 după rating">
          {advanced.topWines.length === 0 ? <Empty>Dă note vinurilor și apar aici.</Empty> : (
            <ol className="flex flex-col">
              {advanced.topWines.map((wine) => (
                <WineRow key={wine.id} wine={wine} year={year}>
                  <span className="flex shrink-0 items-center gap-1 text-xs text-muted" title={STAR_LABELS[wine.rating]}>
                    <Star size={13} aria-hidden="true" className="fill-current text-accent" />{wine.rating}
                  </span>
                </WineRow>
              ))}
            </ol>
          )}
        </Section>

        <Section title="Prețuri">
          {priceStats.avg === 0 ? <Empty>Adaugă prețurile de achiziție și apar aici.</Empty> : (
            <>
              <dl className="grid grid-cols-2 gap-2">
                {[
                  ['Preț mediu', priceStats.avg],
                  ['Cel mai scump', priceStats.max],
                  ['Cel mai ieftin', priceStats.min],
                  ['Valoare totală', stats.totalValue, stats.currency],
                ].map(([label, amount, currency]) => (
                  <Card key={label} variant="inset" padding="sm">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="text-base font-semibold">{formatMoney(amount, currency ?? priceStats.currency, { decimals: 0 })}</dd>
                  </Card>
                ))}
              </dl>
              {priceStats.mostExpensive && (
                <p className="text-sm text-muted">
                  Cel mai scump vin:{' '}
                  <Link href={`/wines/${priceStats.mostExpensive.id}`} className={cx('rounded-control font-semibold text-fg hover:text-[var(--link-hover)]', focusRing)}>{priceStats.mostExpensive.name}</Link>
                  {' · '}{formatMoney(priceStats.mostExpensive.purchasePrice, priceStats.currency)}
                </p>
              )}
            </>
          )}
        </Section>

        <Section title="Maturitate" href="/planner" aside="Plan de consum">
          {overdue.length + readyNow.length + soon.length === 0 ? <Empty>Adaugă fereastra de consum la vinuri și apar aici.</Empty> : (
            <ul className="flex flex-col">
              {overdue.map((wine) => (
                <WineRow key={wine.id} wine={wine} year={year}><Badge tone="urgent" dot>trecut din {wine.drinkUntil ?? wine.readyYear}</Badge></WineRow>
              ))}
              {readyNow.map((wine) => (
                <WineRow key={wine.id} wine={wine} year={year}><Badge tone="accent" dot>la vârf</Badge></WineRow>
              ))}
              {soon.map((wine) => (
                <WineRow key={wine.id} wine={wine} year={year}><Badge dot>din {wine.readyYear}</Badge></WineRow>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section title="Adăugate recent" href="/wines?sort=newest&status=all">
        {recentWines.length === 0 ? <Empty>Colecția e goală. Adaugă primul vin din butonul „Adaugă o sticlă”.</Empty> : (
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {recentWines.map((wine) => (
              <WineRow key={wine.id} wine={wine} year={year}>
                <span className="shrink-0 text-xs text-muted">{[TYPE_BY_ID[wine.type]?.label, wine.country].filter(Boolean).join(' · ')}</span>
              </WineRow>
            ))}
          </ul>
        )}
      </Section>
    </Page>
  );
}
