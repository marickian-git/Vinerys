'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronLeft, Heart, Pencil, QrCode, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { cx, focusRing } from '@/components/ui/cx';
import { deleteWine, toggleFavorite } from '@/utils/actions';
import { useCellar } from '@/components/nav/CellarContext';

const iconButton = cx('flex size-11 items-center justify-center rounded-pill text-fg hover:bg-chip', focusRing);

// Bara de sus a paginii vinului (macheta D-Detaliu): înapoi + favorit, etichete QR, editare, ștergere
export default function WineToolbar({ wineId, isFavorite }: { wineId: string; isFavorite: boolean }) {
  const t = useTranslations('wine');
  const router = useRouter();
  const [favorite, setFavorite] = useState(isFavorite);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const { canEdit } = useCellar();

  const toggle = () => {
    const next = !favorite;
    setFavorite(next);
    startTransition(async () => {
      try {
        await toggleFavorite(wineId);
        toast.success(next ? t('favoriteAdded') : t('favoriteRemoved'));
        router.refresh();
      } catch {
        setFavorite(!next);
        toast.error(t('favoriteError'));
      }
    });
  };

  const remove = () => {
    if (!confirmDelete) return setConfirmDelete(true);
    startTransition(async () => {
      try {
        await deleteWine(wineId);
        toast.success(t('deleted'));
        router.push('/wines');
      } catch {
        toast.error(t('deleteError'));
        setConfirmDelete(false);
      }
    });
  };

  return (
    <div className="flex items-center justify-between gap-2">
      <Link href="/wines" aria-label={t('back')} className={iconButton}>
        <ChevronLeft size={22} aria-hidden="true" />
      </Link>
      {canEdit && <div className="flex items-center gap-1">
        <button type="button" onClick={toggle} aria-pressed={favorite} aria-label={t('favorite')} disabled={pending} className={iconButton}>
          <Heart size={20} aria-hidden="true" className={favorite ? 'fill-current text-accent' : undefined} />
        </button>
        <Link href={`/wines/${wineId}/labels`} aria-label={t('qrLabels')} className={iconButton}>
          <QrCode size={20} aria-hidden="true" />
        </Link>
        <Link href={`/wines/edit/${wineId}`} aria-label={t('edit')} className={iconButton}>
          <Pencil size={19} aria-hidden="true" />
        </Link>
        {confirmDelete ? (
          <Button size="sm" variant="secondary" onClick={remove} loading={pending} onBlur={() => setConfirmDelete(false)} icon={<Trash2 size={16} aria-hidden="true" />}>
            {t('confirmDelete')}
          </Button>
        ) : (
          <button type="button" onClick={remove} aria-label={t('delete')} className={iconButton}>
            <Trash2 size={19} aria-hidden="true" />
          </button>
        )}
      </div>}
    </div>
  );
}
