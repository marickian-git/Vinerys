import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import { cx, focusRing } from '@/components/ui/cx';
import { getValueReport } from '@/utils/actions';
import { formatMoney } from '@/utils/currency';
import { formatRoi } from '@/utils/valuation';

export const metadata = { title: 'Valoarea pivniței — Vinerys' };

function WineRows({ title, rows, currency }) {
  if (!rows.length) return null;
  return (
    <Card as="section" className="flex flex-col gap-3">
      <h2 className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{title}</h2>
      <ul className="flex flex-col gap-1">
        {rows.map((r) => (
          <li key={r.id} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
            <Link href={`/wines/${r.id}`} className={cx('min-w-0 flex-1 rounded-control font-semibold hover:text-[var(--link-hover)]', focusRing)}>
              {r.name}{r.vintage ? ` ${r.vintage}` : ''}
            </Link>
            <span className="text-muted">{formatMoney(r.purchasePrice, currency)} → {formatMoney(r.estimatedValue, currency)}</span>
            {/* Semnul duce sensul; culoarea rămâne a textului, ca să treacă AA în toate temele */}
            <strong className="min-w-14 text-right font-semibold">{formatRoi(r.roi)}</strong>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// CELLAR-008: cost, valoare estimată, câștig și ROI pentru vinurile din pivniță
export default async function ValuePage() {
  const report = await getValueReport();
  const { currency } = report;
  const stats = [
    ['Valoare estimată', formatMoney(report.totalValue, currency, { decimals: 0 })],
    ['Cost (vinuri cu preț)', formatMoney(report.cost, currency, { decimals: 0 })],
    ['Câștig', `${report.gain >= 0 ? '+' : ''}${formatMoney(report.gain, currency, { decimals: 0 })}`],
    ['ROI', formatRoi(report.roi)],
  ];
  return (
    <Page
      title="Valoarea pivniței"
      subtitle={report.missing > 0 ? `${report.missing} ${report.missing === 1 ? 'vin nu are' : 'vinuri nu au'} preț de achiziție sau valoare estimată și nu intră în ROI.` : null}
    >
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value], i) => (
          <div
            key={label}
            className="flex min-h-[104px] flex-col justify-between gap-2 rounded-card border border-border p-4 [backdrop-filter:var(--blur)]"
            style={{ background: `var(--kpi-${i + 1}-bg)`, color: `var(--kpi-${i + 1}-fg)` }}
          >
            <dt className="text-[13px] font-semibold opacity-80">{label}</dt>
            <dd className="font-display text-[28px] leading-none [font-weight:var(--display-weight)]">{value}</dd>
          </div>
        ))}
      </dl>
      <WineRows title="Cele mai mari câștiguri" rows={report.gainers} currency={currency} />
      <WineRows title="Pierderi" rows={report.losers} currency={currency} />
      <Link
        href="/value/report"
        className={cx('flex min-h-14 items-center justify-between gap-3 rounded-card border border-border bg-surface px-5 py-4 font-semibold hover:bg-chip [backdrop-filter:var(--blur)]', focusRing)}
      >
        Raport pentru asigurare (printabil / PDF)
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </Page>
  );
}
