import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Star } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import { Bottle } from '@/components/home/WineVisual';
import MaturityCurve from '@/components/wine/MaturityCurve';
import OpenBottle from '@/components/wine/OpenBottle';
import WineToolbar from '@/components/wine/WineToolbar';
import ReorderCard from '@/components/wines/ReorderCard';
import TastingJournal from '@/components/wines/TastingJournal';
import ValueHistory from '@/components/wines/ValueHistory';
import WinePairing from '@/components/wines/WinePairing';
import { getFollowUps, getSimilarWines, getTastings, getWineById, getWineValuations } from '@/utils/actions';
import { STATUSES, timeLeft, TYPE_BY_ID } from '@/utils/cellar';
import { formatMoney } from '@/utils/currency';
import { getDisplayImageUrl } from '@/utils/mediaUrl';
import { pairingKey } from '@/utils/pairing';
import { reorderLinks, shouldSuggestReorder } from '@/utils/reorder';
import { wineColor } from '@/utils/wineColor';

export async function generateMetadata({ params }) {
  const { id } = await params;
  try {
    const wine = await getWineById(id);
    return { title: `${wine.name} — Vinerys` };
  } catch {
    return { title: 'Vin — Vinerys' };
  }
}

const STATUS_LABEL = Object.fromEntries(STATUSES.map((status) => [status.id, status.label]));
const BADGE_TONE = { urgent: 'urgent', soon: 'accent', calm: 'neutral' };
// Pe tabletă plăcile stau pe un rând; pe desktop, în coloana îngustă, câte două
const FACT_GRID = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-2',
  4: 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-2',
};

function Section({ title, id, action, children, className }) {
  return (
    <Card as="section" id={id} className={cx('flex flex-col gap-3 scroll-mt-6', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{title}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

function Chips({ items }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => <li key={item}><Badge>{item}</Badge></li>)}
    </ul>
  );
}

function Rating({ value }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`Rating ${value} din 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={16} aria-hidden="true" className={i < value ? 'fill-current text-accent' : 'text-muted'} />
      ))}
    </span>
  );
}

export default async function WineDetailPage({ params }) {
  const { id } = await params;

  let wine;
  try {
    wine = await getWineById(id);
  } catch {
    notFound();
  }
  const [tastings, followUps, similar, valuations] = await Promise.all([
    getTastings({ wineId: wine.id }), getFollowUps({ wineId: wine.id, minAgeHours: 0 }), getSimilarWines(wine.id), getWineValuations(wine.id),
  ]);

  const now = new Date();
  const color = wineColor(wine, now.getFullYear());
  const left = timeLeft(wine, now);
  const inCellar = wine.status === 'IN_CELLAR' && wine.quantity > 0;
  const image = wine.labelImageUrl || wine.bottleImageUrl;
  const windowText = Number.isInteger(wine.drinkUntil)
    ? (Number.isInteger(wine.drinkFrom) && wine.drinkFrom < wine.drinkUntil ? `${wine.drinkFrom}–${wine.drinkUntil}` : `până în ${wine.drinkUntil}`)
    : null;

  // Sticlele apar mereu; celelalte plăci doar când avem date (fără rânduri de „—”)
  const facts = [
    { id: 'bottles', label: 'Sticle', value: wine.quantity },
    { id: 'serving', label: 'Servire', value: wine.servingTemperature?.trim() },
    { id: 'zone', label: 'Zonă', value: wine.cellarLocation?.trim() },
    { id: 'value', label: 'Valoare', value: wine.estimatedValue ? formatMoney(wine.estimatedValue, wine.currency, { decimals: 0 }) : null },
  ].filter((fact) => fact.id === 'bottles' || fact.value);
  const details = [
    ['Producător', wine.producer],
    ['Țară', wine.country],
    ['Regiune', [wine.region, wine.subregion].filter(Boolean).join(' · ')],
    ['Soiuri', wine.grapeVarieties?.filter(Boolean).join(', ')],
    ['An recoltă', wine.vintage],
    ['Alcool', wine.alcoholPercentage ? `${wine.alcoholPercentage}%` : null],
    ['Mărime sticlă', wine.bottleSize],
    ['Potențial de maturare', wine.agingPotential],
    ['Preț de achiziție', wine.purchasePrice ? formatMoney(wine.purchasePrice, wine.currency) : null],
    ['Data achiziției', wine.purchaseDate ? new Date(wine.purchaseDate).toLocaleDateString('ro-RO') : null],
    ['Status', STATUS_LABEL[wine.status]],
  ].filter(([, value]) => value || value === 0);

  const aromas = (wine.aromaProfile ?? []).filter(Boolean);
  const pairings = (wine.foodPairing ?? []).filter(Boolean);
  const hasValue = valuations.length > 1 || (wine.purchasePrice && wine.estimatedValue);

  return (
    <div className="relative min-h-screen overflow-hidden bg-bg font-body text-fg">
      {/* Aura în culoarea vinului (macheta D): o culoare de date, aceeași în toate temele */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 size-[420px] -translate-x-1/2 rounded-full opacity-40 blur-[90px] lg:left-[18%]"
        style={{ background: color.hex }}
      />

      <div className="relative mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pt-3 pb-[calc(112px+env(safe-area-inset-bottom,0px))] sm:px-6 lg:px-8 lg:pt-6 lg:pb-12">
        <WineToolbar wineId={wine.id} isFavorite={wine.isFavorite} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:gap-10">
          <header className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
            <div className="flex h-56 items-end justify-center lg:h-80">
              {image ? (
                <img
                  src={getDisplayImageUrl(image, { width: 960 })} alt={`Eticheta: ${wine.name}`}
                  className="h-full max-w-full rounded-card border border-border object-contain shadow-[var(--shadow-card)]"
                />
              ) : (
                <div className="flex flex-col items-center">
                  <Bottle color={color.hex} id={`wine-${wine.id}`} className="h-[186px] w-[62px] lg:h-[240px] lg:w-20" />
                  <span aria-hidden="true" className="-mt-1.5 h-3 w-28 rounded-full bg-black/50 blur-md" />
                </div>
              )}
            </div>

            <div className="flex flex-col items-center gap-1 text-center lg:items-start lg:text-left">
              <span className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
                {[TYPE_BY_ID[wine.type]?.label, wine.vintage, wine.alcoholPercentage && `${wine.alcoholPercentage}%`].filter(Boolean).join(' · ')}
              </span>
              <h1 className="font-display text-[32px] leading-[1.05] [font-weight:var(--display-weight)] lg:text-[42px]">{wine.name}</h1>
              <span className="text-sm text-muted">
                {[wine.producer, [wine.region, wine.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || 'Producător necunoscut'}
              </span>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                {inCellar && left.urgency.phase !== 'unknown' && <Badge tone={BADGE_TONE[left.tone]} dot>{left.urgency.label}</Badge>}
                {!inCellar && <Badge>{STATUS_LABEL[wine.status] ?? 'Fără stoc'}</Badge>}
                {wine.rating ? <Rating value={wine.rating} /> : null}
              </div>
            </div>

            <dl className={cx('grid gap-2', FACT_GRID[facts.length])}>
              {facts.map((fact) => (
                <Card key={fact.id} padding="sm" variant="inset">
                  <dt className="text-xs text-muted">{fact.label}</dt>
                  <dd data-testid={`wine-${fact.id}`} className="truncate text-base font-semibold">{fact.value}</dd>
                </Card>
              ))}
            </dl>

            {/* Pe telefon acțiunile stau în bara de jos */}
            <div className="hidden gap-2 lg:flex">
              {inCellar && <OpenBottle wineId={wine.id} quantity={wine.quantity} className="flex-1" />}
              <Button variant="secondary" href="#jurnal" className={inCellar ? undefined : 'flex-1'}>Notează</Button>
            </div>
          </header>

          <div className="flex min-w-0 flex-col gap-4">
            <Section
              title="Fereastra de consum"
              action={windowText && <span className={cx('text-[13px] font-semibold', left.tone === 'calm' ? 'text-muted' : 'text-accent')}>{windowText}</span>}
            >
              {windowText ? (
                <>
                  <MaturityCurve wine={wine} now={now} className="w-full" />
                  <p className="text-sm text-muted">{left.urgency.label}. Forma curbei e orientativă: o știm din fereastra de consum, nu din degustări.</p>
                </>
              ) : (
                <p className="text-sm text-muted">
                  Nu știm încă fereastra de consum. <Link href={`/wines/edit/${wine.id}`} className={cx('rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>Adaug-o</Link> sau scanează eticheta, și îți spunem când e la vârf.
                </p>
              )}
            </Section>

            {(aromas.length > 0 || pairings.length > 0) && (
              <Section title="Arome și potriviri">
                {aromas.length > 0 && <Chips items={aromas} />}
                {pairings.length > 0 && (
                  <p className="text-sm text-muted">Merge cu <span className="font-semibold text-fg">{pairings.join(', ')}</span></p>
                )}
              </Section>
            )}

            <Section title="Jurnal de degustare" id="jurnal">
              <TastingJournal key={followUps[0]?.at?.toISOString() ?? 'none'} wineId={wine.id} tastings={tastings} followUpAt={followUps[0]?.at ?? null} />
            </Section>

            <Section title="Ce gătesc cu el?">
              <WinePairing wineId={wine.id} initialPairing={wine.pairingKey === pairingKey(wine) ? wine.pairing : null} />
            </Section>

            {wine.tastingNotes && (
              <Section title="Notițe">
                <p className="font-display text-lg italic leading-relaxed">„{wine.tastingNotes}”</p>
              </Section>
            )}

            {shouldSuggestReorder(wine) && (
              <Section title="Cumpără din nou">
                <ReorderCard wineId={wine.id} links={reorderLinks(wine)} />
              </Section>
            )}

            {hasValue && (
              <Section title="Valoare în timp">
                <ValueHistory wine={wine} valuations={valuations} />
              </Section>
            )}

            {similar.length > 0 && (
              <Section title="Asemănătoare din pivniță">
                <ul className="flex flex-col">
                  {similar.map(({ wine: other }) => (
                    <li key={other.id}>
                      <Link href={`/wines/${other.id}`} className={cx('flex min-h-11 items-center rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>
                        {other.name}{other.vintage ? ` ${other.vintage}` : ''}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <Section title="Detalii">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                {details.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-muted">{label}</dt>
                    <dd className="text-right font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          </div>
        </div>
      </div>

      {/* Bara de jos pe telefon (macheta D): înlocuiește meniul plutitor pe pagina vinului */}
      <div className="fixed inset-x-4 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-40 flex gap-2 rounded-pill border border-border bg-surface p-2 shadow-[var(--shadow-panel)] [backdrop-filter:var(--blur)] lg:hidden">
        {inCellar && <OpenBottle wineId={wine.id} quantity={wine.quantity} className="flex-1" />}
        <Button variant="secondary" href="#jurnal" className={inCellar ? undefined : 'flex-1'}>Notează</Button>
      </div>
    </div>
  );
}
