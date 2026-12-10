'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import toast from 'react-hot-toast';
import { Pencil, Star } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import { consumeWine } from '@/utils/actions';
import { consumeOrQueue } from '@/utils/offline';
import { useCellar } from '@/components/nav/CellarContext';
import { Bottle } from '@/components/home/WineVisual';

const BADGE_TONE: Record<string, string> = { urgent: 'urgent', soon: 'accent', calm: 'neutral' };

/** Un vin pregătit pentru listă (vezi present() din app/(dashboard)/wines/page.tsx) */
export interface CellarRow {
  id: string;
  name: string;
  title: string;
  producer: string | null;
  origin: string;
  kind: string;
  zone: string | null;
  quantity: number;
  status: string;
  statusLabel: string;
  isFavorite: boolean;
  alcohol: number | null;
  value: string | null;
  color: string;
  image: string | null;
  left: { label: string; tone: string };
  urgencyLabel: string;
  window: string | null;
  bar: { start: number; end: number } | null;
  aromas: string[];
  pairings: string[];
  temperature: string | null;
}

/** Axa anilor pentru barele ferestrei de consum (poziții 0–1) */
export interface CellarAxis {
  from: number;
  to: number;
  today: number;
}
const DESKTOP = '(min-width: 1024px)';

function WindowBar({ bar, today, className }: { bar: CellarRow['bar']; today: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cx('relative block h-2 rounded-pill bg-track', className)}>
      {bar && <span className="absolute inset-y-0 rounded-pill bg-accent opacity-80" style={{ left: `${bar.start * 100}%`, width: `${Math.max(2, (bar.end - bar.start) * 100)}%` }} />}
      <span className="absolute -inset-y-1 w-0.5 rounded-pill bg-fg" style={{ left: `${today * 100}%` }} />
    </span>
  );
}

function Row({ wine, today, selected, onSelect }: { wine: CellarRow; today: number; selected: boolean; onSelect: (id: string) => void }) {
  const t = useTranslations('cellar');
  return (
    <li>
      <Link
        href={`/wines/${wine.id}`}
        aria-current={selected ? 'true' : undefined}
        onClick={(event) => {
          // Pe desktop rândul deschide detaliul alături; pe telefon merge la pagina vinului
          if (window.matchMedia(DESKTOP).matches) {
            event.preventDefault();
            onSelect(wine.id);
          }
        }}
        className={cx(
          'grid min-h-[60px] grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-3 rounded-[18px] border px-3 py-2 transition',
          'xl:grid-cols-[10px_minmax(0,1fr)_110px_auto] 2xl:grid-cols-[10px_minmax(0,1fr)_120px_140px_auto]',
          // Selecția se vede doar pe desktop, unde detaliul e alături
          selected ? 'border-hairline bg-surface lg:border-accent lg:bg-chip' : 'border-hairline bg-surface hover:bg-chip',
          focusRing,
        )}
      >
        <span aria-hidden="true" className="h-[30px] w-2.5 rounded-[5px]" style={{ background: wine.color, boxShadow: `0 0 14px ${wine.color}` }} />
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-1.5 truncate text-sm font-semibold">
            {wine.isFavorite && <Star size={13} aria-label={t('favorite')} className="shrink-0 fill-current text-accent" />}
            <span className="truncate">{wine.title}</span>
          </span>
          <span className="truncate text-xs text-muted">{[wine.kind, wine.origin].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="hidden truncate text-xs text-muted 2xl:block">{wine.zone || '—'}</span>
        <span className="hidden 2xl:block"><WindowBar bar={wine.bar} today={today} /></span>
        <span className="hidden text-right text-xs text-muted xl:block 2xl:hidden">{t('bottles', { count: wine.quantity })}</span>
        <span className="flex items-center gap-2">
          <span className="hidden text-xs text-muted 2xl:inline">× {wine.quantity}</span>
          {wine.status === 'IN_CELLAR'
            ? <Badge tone={BADGE_TONE[wine.left.tone]}>{wine.left.label}</Badge>
            : <Badge>{wine.statusLabel}</Badge>}
        </span>
      </Link>
    </li>
  );
}

function Detail({ wine, axis }: { wine: CellarRow; axis: CellarAxis }) {
  const t = useTranslations('cellar');
  const to = useTranslations('offline');
  const { canEdit } = useCellar();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const open = () => {
    if (!confirming) return setConfirming(true);
    startTransition(async () => {
      const result = await consumeOrQueue(wine.id, consumeWine);
      setConfirming(false);
      if (result?.queued) {
        toast.success(to('queued'));
        return;
      }
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.remaining ? t('cheersLeft', { count: result.remaining }) : t('cheersLast'));
      router.refresh();
    });
  };

  const facts = [
    [t('factBottles'), wine.quantity],
    [t('factZone'), wine.zone || '—'],
    [t('factValue'), wine.value ? t('perBottle', { value: wine.value }) : '—'],
  ];

  return (
    <Card as="section" aria-label={t('detail', { wine: wine.title })} className="flex flex-col gap-4">
      <div className="flex gap-4">
        <div className="relative h-36 w-24 shrink-0 overflow-hidden rounded-control bg-inset">
          {wine.image
            ? <img src={wine.image} alt="" className="size-full object-cover" />
            : <Bottle color={wine.color} id={`detail-${wine.id}`} className="absolute inset-0 m-auto h-[120px] w-10" />}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs text-muted">{[wine.kind, wine.alcohol && `${wine.alcohol}%`].filter(Boolean).join(' · ')}</span>
          <h2 className="font-display text-2xl leading-tight [font-weight:var(--display-weight)]">{wine.name}</h2>
          <span className="text-[13px] text-muted">{[wine.producer, wine.origin].filter(Boolean).join(' · ')}</span>
          <span className="mt-1"><Badge tone={BADGE_TONE[wine.left.tone]} dot>{wine.urgencyLabel}</Badge></span>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-control bg-inset px-3 py-2">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="truncate text-sm font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      {wine.bar && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-[13px] font-semibold">{t('windowTitle', { window: wine.window ?? '' })}</h3>
          <WindowBar bar={wine.bar} today={axis.today} />
          <span className="flex justify-between text-xs text-muted"><span>{axis.from}</span><span>{t('today')}</span><span>{axis.to}</span></span>
        </div>
      )}

      {wine.aromas.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-[13px] font-semibold">{t('aromas')}</h3>
          <ul className="flex flex-wrap gap-1.5">{wine.aromas.map((aroma) => <li key={aroma}><Badge>{aroma}</Badge></li>)}</ul>
        </div>
      )}

      {(wine.pairings.length > 0 || wine.temperature) && (
        <div className="flex flex-col gap-1.5">
          <h3 className="text-[13px] font-semibold">{t('pairsWith')}</h3>
          <ul className="flex flex-wrap gap-1.5">
            {wine.pairings.map((dish) => <li key={dish}><Badge>{dish}</Badge></li>)}
            {wine.temperature && <li><Badge tone="accent">{wine.temperature}</Badge></li>}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {canEdit && wine.status === 'IN_CELLAR' && wine.quantity > 0 && (
          <Button size="sm" onClick={open} loading={pending} onBlur={() => setConfirming(false)}>
            {confirming ? t('confirm', { count: wine.quantity - 1 }) : t('open')}
          </Button>
        )}
        {canEdit && <Button size="sm" variant="secondary" href={`/wines/edit/${wine.id}`} icon={<Pencil size={16} />}>{t('edit')}</Button>}
        <Button size="sm" variant="ghost" href={`/wines/${wine.id}`}>{t('winePage')}</Button>
      </div>
    </Card>
  );
}

export default function CellarList({ wines, axis }: { wines: CellarRow[]; axis: CellarAxis }) {
  const t = useTranslations('cellar');
  const [selectedId, setSelectedId] = useState(wines[0]?.id);
  const selected = wines.find((wine) => wine.id === selectedId) ?? wines[0];

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start">
      <section aria-label={t('list')} className="min-w-0">
        <div aria-hidden="true" className="hidden px-3 pb-2 text-xs text-muted 2xl:grid 2xl:grid-cols-[10px_minmax(0,1fr)_120px_140px_auto] 2xl:gap-3">
          <span /><span>{t('colWine')}</span><span>{t('colZone')}</span><span>{t('colWindow')}</span><span className="text-right">{t('colBottles')}</span>
        </div>
        <ul className="flex flex-col gap-1.5">
          {wines.map((wine) => (
            <Row key={wine.id} wine={wine} today={axis.today} selected={wine.id === selected?.id} onSelect={setSelectedId} />
          ))}
        </ul>
      </section>
      {selected && (
        <div className="sticky top-6 hidden lg:block">
          <Detail key={selected.id} wine={selected} axis={axis} />
        </div>
      )}
    </div>
  );
}
