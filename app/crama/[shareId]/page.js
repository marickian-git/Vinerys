import Link from 'next/link';
import { Star } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import { cx, focusRing } from '@/components/ui/cx';
import { Bottle } from '@/components/home/WineVisual';
import { TYPE_BY_ID } from '@/utils/cellar';
import prisma from '@/utils/db';
import { getDisplayImageUrl } from '@/utils/mediaUrl';
import { wineColor } from '@/utils/wineColor';

export async function generateMetadata({ params }) {
  const { shareId } = await params;
  const user = await prisma.user.findFirst({
    where: { shareId, shareEnabled: true },
    select: { cellarName: true, name: true },
  });
  if (!user) return { title: 'Colecție — Vinerys' };
  return { title: `${user.cellarName || `Colecția lui ${user.name}`} — Vinerys` };
}

const link = cx('rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing);

function PublicWine({ wine, year }) {
  const color = wineColor(wine, year).hex;
  const image = wine.labelImageUrl || wine.bottleImageUrl;
  return (
    <li>
      <Card className="flex h-full gap-4">
        <div className="relative flex h-28 w-16 shrink-0 items-end justify-center overflow-hidden rounded-control bg-inset">
          {image
            ? <img src={getDisplayImageUrl(image, { width: 240 })} alt="" className="size-full object-cover" />
            : <Bottle color={color} id={`pub-${wine.id}`} className="mb-1 h-[96px] w-8" />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />
            {[TYPE_BY_ID[wine.type]?.label, wine.vintage].filter(Boolean).join(' · ')}
          </span>
          <h3 className="font-display text-xl leading-tight [font-weight:var(--display-weight)]">{wine.name}</h3>
          <span className="truncate text-[13px] text-muted">{[wine.producer, [wine.region, wine.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</span>
          <span className="mt-auto flex flex-wrap items-center gap-2 pt-1">
            <Badge>{wine.quantity} {wine.quantity === 1 ? 'sticlă' : 'sticle'}</Badge>
            {wine.rating ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold" role="img" aria-label={`Rating ${wine.rating} din 5`}>
                <Star size={13} aria-hidden="true" className="fill-current text-accent" />{wine.rating}
              </span>
            ) : null}
          </span>
        </div>
      </Card>
    </li>
  );
}

// Colecția publică (opt-in din Setări): fără prețuri, valori sau zone
export default async function PublicCollectionPage({ params }) {
  const { shareId } = await params;

  const user = await prisma.user.findFirst({
    where: { shareId, shareEnabled: true },
    select: { id: true, name: true, cellarName: true, createdAt: true },
  });

  if (!user) {
    return (
      <Page title="Colecție indisponibilă" subtitle="Această colecție nu există sau nu mai este disponibilă.">
        <Link href="/" className={link}>← Vinerys</Link>
      </Page>
    );
  }

  const wines = await prisma.wine.findMany({
    where: { userId: user.id, status: 'IN_CELLAR' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, name: true, producer: true, country: true, region: true,
      type: true, color: true, vintage: true, grapeVarieties: true,
      quantity: true, rating: true, bottleImageUrl: true, labelImageUrl: true,
      // Câmpuri private, excluse: purchasePrice, estimatedValue, cellarLocation
    },
  });

  const year = new Date().getFullYear();
  const totalBottles = wines.reduce((sum, w) => sum + (w.quantity || 1), 0);
  const byType = Object.entries(wines.reduce((acc, w) => ({ ...acc, [w.type]: (acc[w.type] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const countries = [...new Set(wines.map((w) => w.country).filter(Boolean))];
  const subtitle = countries.length
    ? `${countries.slice(0, 3).join(', ')}${countries.length > 3 ? ` și alte ${countries.length - 3} țări` : ''}`
    : 'O colecție de vinuri aleasă cu grijă';
  const stats = [
    [wines.length, wines.length === 1 ? 'vin' : 'vinuri'],
    [totalBottles, totalBottles === 1 ? 'sticlă' : 'sticle'],
    [countries.length, countries.length === 1 ? 'țară' : 'țări'],
  ];

  return (
    <Page title={user.cellarName || `Colecția lui ${user.name}`} subtitle={subtitle} width="wide" action={<Badge tone="accent">Colecție publică</Badge>}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <dl className="flex gap-6">
          {stats.map(([value, label]) => (
            <div key={label} className="flex flex-col">
              <dd className="font-display text-[32px] leading-none [font-weight:var(--display-weight)]">{value}</dd>
              <dt className="text-[13px] text-muted">{label}</dt>
            </div>
          ))}
        </dl>
        {byType.length > 0 && (
          <ul aria-label="Tipuri" className="flex flex-wrap gap-1.5">
            {byType.map(([type, count]) => (
              <li key={type}>
                <Badge><span aria-hidden="true" className="size-2 rounded-full" style={{ background: TYPE_BY_ID[type]?.color }} />{TYPE_BY_ID[type]?.plural ?? type} · {count}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      {wines.length === 0 ? (
        <p className="text-[15px] text-muted">Această colecție este goală momentan.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {wines.map((wine) => <PublicWine key={wine.id} wine={wine} year={year} />)}
        </ul>
      )}

      <p className="text-center text-sm text-muted">
        Colecție gestionată cu <Link href="/" className={link}>Vinerys</Link>. Îți place? <Link href="/sign-up" className={link}>Creează-ți propria pivniță</Link>.
      </p>
    </Page>
  );
}
