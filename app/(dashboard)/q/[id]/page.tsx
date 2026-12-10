import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Bottle } from '@/components/home/WineVisual';
import { cx, focusRing } from '@/components/ui/cx';
import QuickConsume from '@/components/wines/QuickConsume';
import { getWineById } from '@/utils/actions';
import { wineColor } from '@/utils/wineColor';

export async function generateMetadata() {
  const t = await getTranslations('bottle');
  return { title: t('metaTitle') };
}

// Pagina deschisă de QR-ul de pe sticlă: un tap = o sticlă consumată
export default async function BottlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let wine;
  try {
    wine = await getWineById(id);
  } catch {
    notFound();
  }
  const color = wineColor(wine).hex;
  const t = await getTranslations('bottle');
  return (
    <div className="relative flex min-h-screen justify-center overflow-hidden bg-bg px-4 pt-10 pb-10 font-body text-fg">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 size-[420px] -translate-x-1/2 rounded-full opacity-40 blur-[90px]" style={{ background: color }} />
      <div className="relative flex w-full max-w-[420px] flex-col items-center gap-4 text-center">
        <Bottle color={color} id={`q-${wine.id}`} className="h-[186px] w-[62px]" />
        <span className="text-xs font-semibold tracking-[0.16em] text-muted uppercase">{t('scanned')}</span>
        <h1 className="font-display text-[34px] leading-tight [font-weight:var(--display-weight)]">{wine.name}</h1>
        <p className="text-sm text-muted">{[wine.producer, wine.vintage, wine.cellarLocation].filter(Boolean).join(' · ')}</p>
        <div className="w-full">
          <QuickConsume wineId={wine.id} quantity={wine.quantity} />
        </div>
        <Link href={`/wines/${wine.id}`} className={cx('inline-flex min-h-11 items-center rounded-control text-sm font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>
          {t('details')}
        </Link>
      </div>
    </div>
  );
}
