import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import SommelierChat from '@/components/SommelierChat';
import WeekendPlan from '@/components/WeekendPlan';
import { getCellarOverview, getWeekendPlan } from '@/utils/actions';

export const metadata = { title: 'Sommelier — Vinerys' };

const SOURCES = ['Sticlele din pivniță și zonele lor', 'Ferestrele de consum (urgența)', 'Aromele și potrivirile salvate', 'Ratingurile și notițele tale de degustare'];

// Sommelier pe tokeni (macheta W-Sommelier): conversația la stânga, planul și contextul la dreapta
export default async function SommelierPage() {
  const [plan, overview] = await Promise.all([getWeekendPlan(), getCellarOverview()]);
  const bottles = overview.bottles;

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg font-body text-fg">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/3 h-[420px] w-[560px] rounded-full opacity-[var(--aura-o)] blur-[110px]" style={{ background: 'var(--aura)' }} />

      <div className="relative mx-auto grid max-w-[1400px] gap-5 px-4 pt-6 pb-10 sm:px-6 lg:grid-cols-[minmax(0,3fr)_minmax(300px,2fr)] lg:px-8 lg:pt-9">
        <header className="flex flex-col gap-0.5 lg:col-span-2">
          <h1 className="font-display text-[34px] leading-none [font-weight:var(--display-weight)] lg:text-[44px]">Sommelier</h1>
          <p className="text-sm text-muted">
            {bottles ? `Alege doar din cele ${bottles} ${bottles === 1 ? 'sticlă' : 'de sticle'} ale tale` : 'Adaugă sticle în pivniță și îți recomand doar din ele'}
          </p>
        </header>

        <Card as="section" aria-label="Conversație" padding="lg" className="flex min-h-[420px] min-w-0 flex-col lg:min-h-[640px]">
          <SommelierChat />
        </Card>

        <aside aria-label="Context" className="flex min-w-0 flex-col gap-4">
          <Card as="section" aria-labelledby="weekend-plan" className="flex flex-col gap-3">
            <h2 id="weekend-plan" className="font-display text-[24px] leading-tight [font-weight:var(--display-weight)]">Planul weekendului</h2>
            <WeekendPlan plan={plan} />
          </Card>

          <Link
            href="/pairing"
            className={cx('flex min-h-14 items-center justify-between gap-3 rounded-card border border-border bg-surface px-5 py-4 hover:bg-chip [backdrop-filter:var(--blur)]', focusRing)}
          >
            <span className="flex flex-col">
              <span className="font-semibold">Ce gătesc azi?</span>
              <span className="text-[13px] text-muted">Pornești de la mâncare (scris, cu vocea sau o poză) și alegi din pivniță</span>
            </span>
            <ArrowRight size={18} aria-hidden="true" className="shrink-0" />
          </Link>

          <Card as="section" aria-labelledby="sommelier-sources" className="hidden flex-col gap-2.5 lg:flex">
            <h2 id="sommelier-sources" className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">Ce folosește sommelierul</h2>
            <ul className="flex flex-col gap-2">
              {SOURCES.map((source) => (
                <li key={source} className="flex items-center gap-2.5 text-[13px]">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />{source}
                </li>
              ))}
            </ul>
            <span className="text-xs text-muted">Sugestiile AI sunt marcate separat de notițele tale.</span>
          </Card>
        </aside>
      </div>
    </div>
  );
}
