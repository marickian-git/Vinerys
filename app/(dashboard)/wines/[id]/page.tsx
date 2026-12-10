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
import PurchaseLots from '@/components/wines/PurchaseLots';
import WineHistory from '@/components/wines/WineHistory';
import WinePairing from '@/components/wines/WinePairing';
import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { getFollowUps, getSimilarWines, getTastings, getWineById, getWineHistory, getWineLots, getWineSlots, getWineValuations } from '@/utils/actions';
import { locationSummary } from '@/utils/cellarMap';
import { timeLeft } from '@/utils/cellar';
import { formatMoney } from '@/utils/currency';
import { getDisplayImageUrl } from '@/utils/mediaUrl';
import { pairingKey } from '@/utils/pairing';
import { reorderLinks, shouldSuggestReorder } from '@/utils/reorder';
import { wineColor } from '@/utils/wineColor';
import { isYear } from '@/utils/urgency';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const wine = await getWineById(id);
    return { title: `${wine.name} — Vinerys` };
  } catch {
    return { title: (await getTranslations('wine'))('metaFallback') };
  }
}

const BADGE_TONE = { urgent: 'urgent', soon: 'accent', calm: 'neutral' };
// Pe tabletă plăcile stau pe un rând; pe desktop, în coloana îngustă, câte două
const FACT_GRID: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-2',
  4: 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-2',
};

function Section({ title, id, action, children, className }: { title: string; id?: string; action?: React.ReactNode; children?: React.ReactNode; className?: string }) {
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

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => <li key={item}><Badge>{item}</Badge></li>)}
    </ul>
  );
}

function Rating({ value }: { value: number | null }) {
  const t = useTranslations('wine');
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={t('rating', { value })}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={16} aria-hidden="true" className={i < value ? 'fill-current text-accent' : 'text-muted'} />
      ))}
    </span>
  );
}

export default async function WineDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let wine;
  try {
    wine = await getWineById(id);
  } catch {
    notFound();
  }
  const [tastings, followUps, similar, valuations, lots, slots, history] = await Promise.all([
    getTastings({ wineId: wine.id }), getFollowUps({ wineId: wine.id, minAgeHours: 0 }), getSimilarWines(wine.id), getWineValuations(wine.id), getWineLots(wine.id), getWineSlots(wine.id), getWineHistory(wine.id),
  ]);

  const t = await getTranslations();
  const locale = await getLocale();
  const now = new Date();
  const color = wineColor(wine, now.getFullYear());
  const left = timeLeft(wine, now);
  const inCellar = wine.status === 'IN_CELLAR' && wine.quantity > 0;
  const image = wine.labelImageUrl || wine.bottleImageUrl;
  const windowText = isYear(wine.drinkUntil)
    ? (isYear(wine.drinkFrom) && wine.drinkFrom < wine.drinkUntil ? `${wine.drinkFrom}–${wine.drinkUntil}` : t('wine.windowUntil', { year: wine.drinkUntil }))
    : null;

  // Sticlele apar mereu; celelalte plăci doar când avem date (fără rânduri de „—”)
  const facts = [
    { id: 'bottles', label: t('wine.factBottles'), value: wine.quantity },
    { id: 'serving', label: t('wine.factServing'), value: wine.servingTemperature?.trim() },
    // Pe harta pivniței (4.1): „Raft A · B3, B4”, cu link spre hartă și locașurile evidențiate
    {
      id: 'zone',
      label: t('wine.factZone'),
      value: slots.length ? (
        <Link href={`/wines/map?wine=${wine.id}`} className={cx('rounded-control text-link hover:text-[var(--link-hover)]', focusRing)}>
          {locationSummary(slots).map(({ rack, labels }) => `${rack} · ${labels.join(', ')}`).join('; ')}
        </Link>
      ) : wine.cellarLocation?.trim(),
    },
    { id: 'value', label: t('wine.factValue'), value: wine.estimatedValue ? formatMoney(wine.estimatedValue, wine.currency, { decimals: 0 }) : null },
  ].filter((fact) => fact.id === 'bottles' || fact.value);
  const details = [
    [t('wine.producer'), wine.producer],
    [t('wine.country'), wine.country],
    [t('wine.region'), [wine.region, wine.subregion].filter(Boolean).join(' · ')],
    [t('wine.grapes'), wine.grapeVarieties?.filter(Boolean).join(', ')],
    [t('wine.vintage'), wine.vintage],
    [t('wine.alcohol'), wine.alcoholPercentage ? `${wine.alcoholPercentage}%` : null],
    [t('wine.bottleSize'), wine.bottleSize],
    [t('wine.aging'), wine.agingPotential],
    [t('wine.purchasePrice'), wine.purchasePrice ? formatMoney(wine.purchasePrice, wine.currency) : null],
    [t('wine.purchaseDate'), wine.purchaseDate ? new Date(wine.purchaseDate).toLocaleDateString(locale) : null],
    [t('wine.status'), t(`wineStatus.${wine.status}`)],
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
                  src={getDisplayImageUrl(image, { width: 960 })} alt={t('wine.label', { wine: wine.name })}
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
                {[t(`wineType.${wine.type}`), wine.vintage, wine.alcoholPercentage && `${wine.alcoholPercentage}%`].filter(Boolean).join(' · ')}
              </span>
              <h1 className="font-display text-[32px] leading-[1.05] [font-weight:var(--display-weight)] lg:text-[42px]">{wine.name}</h1>
              <span className="text-sm text-muted">
                {[wine.producer, [wine.region, wine.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || t('wine.unknownProducer')}
              </span>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                {inCellar && left.urgency.phase !== 'unknown' && <Badge tone={BADGE_TONE[left.tone]} dot>{t(`urgency.${left.urgency.message.key}`, left.urgency.message.values)}</Badge>}
                {!inCellar && <Badge>{wine.status === 'IN_CELLAR' ? t('wine.noStock') : t(`wineStatus.${wine.status}`)}</Badge>}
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
              <Button variant="secondary" href="#jurnal" className={inCellar ? undefined : 'flex-1'}>{t('wine.note')}</Button>
            </div>
          </header>

          <div className="flex min-w-0 flex-col gap-4">
            <Section
              title={t('wine.windowTitle')}
              action={windowText && <span className={cx('text-[13px] font-semibold', left.tone === 'calm' ? 'text-muted' : 'text-accent')}>{windowText}</span>}
            >
              {windowText ? (
                <>
                  <MaturityCurve wine={wine} now={now} className="w-full" />
                  <p className="text-sm text-muted">{t('wine.curveNote', { urgency: t(`urgency.${left.urgency.message.key}`, left.urgency.message.values) })}</p>
                </>
              ) : (
                <p className="text-sm text-muted">
                  {t.rich('wine.windowMissing', {
                    link: (chunks) => <Link href={`/wines/edit/${wine.id}`} className={cx('rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>{chunks}</Link>,
                  })}
                </p>
              )}
            </Section>

            {(aromas.length > 0 || pairings.length > 0) && (
              <Section title={t('wine.aromasTitle')}>
                {aromas.length > 0 && <Chips items={aromas} />}
                {pairings.length > 0 && (
                  <p className="text-sm text-muted">{t.rich('wine.pairsWith', { dishes: pairings.join(', '), strong: (chunks) => <span className="font-semibold text-fg">{chunks}</span> })}</p>
                )}
              </Section>
            )}

            <Section title={t('wine.journal')} id="jurnal">
              <TastingJournal key={followUps[0]?.at?.toISOString() ?? 'none'} wineId={wine.id} tastings={tastings} followUpAt={followUps[0]?.at ?? null} />
            </Section>

            <Section title={t('wine.cook')}>
              <WinePairing wineId={wine.id} initialPairing={wine.pairingKey === pairingKey(wine) ? wine.pairing : null} />
            </Section>

            {wine.tastingNotes && (
              <Section title={t('wine.notes')}>
                <p className="font-display text-lg italic leading-relaxed">„{wine.tastingNotes}”</p>
              </Section>
            )}

            {shouldSuggestReorder(wine) && (
              <Section title={t('wine.reorder')}>
                <ReorderCard wineId={wine.id} links={reorderLinks(wine)} />
              </Section>
            )}

            {(inCellar || lots.length > 0) && (
              <Section title={t('lots.title')}>
                <PurchaseLots wineId={wine.id} lots={lots} />
              </Section>
            )}

            {history.logs.length > 0 && (
              <Section title={t('history.title')}>
                <WineHistory logs={history.logs} viewerId={history.viewerId} />
              </Section>
            )}

            {hasValue && (
              <Section title={t('wine.valueHistory')}>
                <ValueHistory wine={wine} valuations={valuations} />
              </Section>
            )}

            {similar.length > 0 && (
              <Section title={t('wine.similar')}>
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

            <Section title={t('wine.details')}>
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
        <Button variant="secondary" href="#jurnal" className={inCellar ? undefined : 'flex-1'}>{t('wine.note')}</Button>
      </div>
    </div>
  );
}
