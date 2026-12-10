import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowUpRight } from 'lucide-react';
import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import { cx, focusRing } from '@/components/ui/cx';
import ReserveGiftButton from '@/components/lists/ReserveGiftButton';
import { publicList } from '@/server/lists';

export async function generateMetadata() {
  const t = await getTranslations('publicList');
  return { title: t('metaTitle'), robots: { index: false } };
}

// Pagina publică a unei liste (fără cont). Pe listele de cadouri, vizitatorii pot rezerva un vin.
export default async function PublicListPage({ params }: { params: Promise<{ shareId: string }> }) {
  const { shareId } = await params;
  const list = await publicList(shareId);
  if (!list) notFound();
  const t = await getTranslations('publicList');
  const gifts = list.kind === 'GIFTS';
  const subtitle = [
    t('from', { owner: list.owner }),
    list.description,
    gifts && t('giftsHint'),
  ].filter(Boolean).join('. ');
  return (
    <Page title={list.name} subtitle={subtitle}>
      <ul className="flex flex-col gap-3">
        {list.items.map((item) => (
          <li key={item.id}>
            <Card className={cx('flex flex-wrap items-center gap-3', item.purchased && 'opacity-60')}>
              <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                <span className="font-display text-xl leading-tight [font-weight:var(--display-weight)]">{item.name}{item.vintage ? ` ${item.vintage}` : ''}</span>
                {(item.producer || item.note) && <span className="text-[13px] text-muted">{[item.producer, item.note].filter(Boolean).join(' · ')}</span>}
              </div>
              {item.url && (
                <a
                  href={item.url} target="_blank" rel="noopener noreferrer nofollow"
                  className={cx('inline-flex min-h-11 items-center gap-1 rounded-control text-[13px] font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}
                >
                  {t('where')} <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              )}
              {gifts && !item.purchased && <ReserveGiftButton shareId={shareId} itemId={item.id} reserved={item.reserved} />}
            </Card>
          </li>
        ))}
      </ul>
    </Page>
  );
}
