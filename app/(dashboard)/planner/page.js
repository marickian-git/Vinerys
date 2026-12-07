import Link from 'next/link';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import { cx, focusRing } from '@/components/ui/cx';
import WeekendPlan from '@/components/WeekendPlan';
import { getConsumptionPlan, getWeekendPlan } from '@/utils/actions';
import { wineColor } from '@/utils/wineColor';

export const metadata = { title: 'Plan de consum — Vinerys' };

const STATUS = {
  overdue: { label: 'Trecut de vârf', tone: 'urgent' },
  ending: { label: 'Ultimul an', tone: 'accent' },
  peak: { label: 'În fereastră', tone: 'neutral' },
};

const link = cx('min-w-0 flex-1 truncate rounded-control font-semibold hover:text-[var(--link-hover)]', focusRing);

// CELLAR-006: câte sticle să deschizi în fiecare an, ca niciuna să nu treacă de vârf
export default async function PlannerPage() {
  const [plan, weekend] = await Promise.all([getConsumptionPlan(), getWeekendPlan()]);
  const max = Math.max(1, ...plan.years.map((y) => y.bottles));
  const total = plan.years.reduce((sum, y) => sum + y.bottles, 0) + (plan.later?.bottles ?? 0);
  const thisYear = plan.years[0];

  return (
    <Page
      title="Plan de consum"
      subtitle={(
        <>
          {thisYear.bottles > 0
            ? <>În {thisYear.year} ar trebui să deschizi <strong className="font-semibold text-fg">{thisYear.bottles}</strong> {thisYear.bottles === 1 ? 'sticlă' : 'sticle'}{plan.overdue > 0 && <>, dintre care <strong className="font-semibold text-fg">{plan.overdue} trecute de vârf</strong></>}. </>
            : <>Nimic urgent în {thisYear.year}. </>}
          {total > 0
            ? `Planul împarte cele ${total} ${total === 1 ? 'sticlă' : 'sticle'} cu fereastră cunoscută pe anii în care sunt bune de băut.`
            : 'Niciun vin nu are încă fereastra de consum; completeaz-o și vinul intră în plan.'}
        </>
      )}
    >
      <Card as="section" aria-labelledby="weekend" className="flex flex-col gap-3">
        <h2 id="weekend" className="font-display text-[24px] leading-tight [font-weight:var(--display-weight)]">Weekendul ăsta</h2>
        <WeekendPlan plan={weekend} />
      </Card>

      {total > 0 && (
        <Card as="section" aria-label="Sticle de deschis pe an" className="flex flex-col gap-1.5">
          <div role="img" aria-label="Sticle de deschis pe an" className="grid h-28 items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${plan.years.length}, minmax(0, 1fr))` }}>
            {plan.years.map((y) => (
              <div
                key={y.year}
                className={cx('rounded-t-[6px]', y.wines.some((w) => w.status === 'overdue') ? 'bg-urgent' : 'bg-accent', !y.bottles && 'opacity-25')}
                style={{ height: `${Math.max(3, (y.bottles / max) * 100)}%` }}
              />
            ))}
          </div>
          <div aria-hidden="true" className="grid gap-1.5 text-center text-[11px] text-muted" style={{ gridTemplateColumns: `repeat(${plan.years.length}, minmax(0, 1fr))` }}>
            {plan.years.map((y) => <span key={y.year}>{String(y.year).slice(2)}</span>)}
          </div>
        </Card>
      )}

      {plan.years.filter((y) => y.bottles > 0).map((y) => (
        <Card as="section" key={y.year} className="flex flex-col gap-3">
          <h2 className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{y.year} · {y.bottles} {y.bottles === 1 ? 'sticlă' : 'sticle'}</h2>
          <ul className="flex flex-col gap-2">
            {y.wines.map((w) => (
              <li key={w.wineId} className="flex min-h-11 items-center gap-3 text-sm">
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: wineColor(w, y.year).hex }} />
                <Link href={`/wines/${w.wineId}`} className={link}>{w.name}{w.vintage ? ` ${w.vintage}` : ''}</Link>
                <Badge tone={STATUS[w.status].tone} dot>{STATUS[w.status].label}</Badge>
                <span className="min-w-8 text-right font-semibold">×{w.bottles}</span>
              </li>
            ))}
          </ul>
        </Card>
      ))}

      {plan.later && <p className="text-sm text-muted">După {plan.later.from - 1}: încă {plan.later.bottles} {plan.later.bottles === 1 ? 'sticlă' : 'sticle'} cu fereastră lungă.</p>}

      {plan.unknown.length > 0 && (
        <Card as="section" variant="inset" className="flex flex-col gap-2 border-dashed">
          <h2 className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">Fără fereastră de consum</h2>
          <p className="text-sm text-muted">Completează „Bea din / până” în fișa vinului ca să intre în plan.</p>
          <ul className="flex flex-col">
            {plan.unknown.map((w) => (
              <li key={w.wineId} className="flex min-h-11 items-center gap-3 text-sm">
                <Link href={`/wines/edit/${w.wineId}`} className={link}>{w.name}</Link>
                <span className="font-semibold">×{w.bottles}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Page>
  );
}
