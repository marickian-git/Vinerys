'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Heart, Pencil, QrCode, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { cx, focusRing } from '@/components/ui/cx';
import { deleteWine, toggleFavorite } from '@/utils/actions';

const iconButton = cx('flex size-11 items-center justify-center rounded-pill text-fg hover:bg-chip', focusRing);

// Bara de sus a paginii vinului (macheta D-Detaliu): înapoi + favorit, etichete QR, editare, ștergere
export default function WineToolbar({ wineId, isFavorite }) {
  const router = useRouter();
  const [favorite, setFavorite] = useState(isFavorite);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !favorite;
    setFavorite(next);
    startTransition(async () => {
      try {
        await toggleFavorite(wineId);
        toast.success(next ? 'Adăugat la favorite' : 'Eliminat din favorite');
        router.refresh();
      } catch {
        setFavorite(!next);
        toast.error('Nu am putut salva favoritul');
      }
    });
  };

  const remove = () => {
    if (!confirmDelete) return setConfirmDelete(true);
    startTransition(async () => {
      try {
        await deleteWine(wineId);
      } catch (error) {
        // deleteWine redirecționează spre /wines; redirect-ul ajunge aici ca excepție
        if (error?.message?.includes('NEXT_REDIRECT') || error?.digest?.startsWith?.('NEXT_REDIRECT')) throw error;
        toast.error('Nu am putut șterge vinul');
        setConfirmDelete(false);
      }
    });
  };

  return (
    <div className="flex items-center justify-between gap-2">
      <Link href="/wines" aria-label="Înapoi la pivniță" className={iconButton}>
        <ChevronLeft size={22} aria-hidden="true" />
      </Link>
      <div className="flex items-center gap-1">
        <button type="button" onClick={toggle} aria-pressed={favorite} aria-label="Favorit" disabled={pending} className={iconButton}>
          <Heart size={20} aria-hidden="true" className={favorite ? 'fill-current text-accent' : undefined} />
        </button>
        <Link href={`/wines/${wineId}/labels`} aria-label="Etichete QR" className={iconButton}>
          <QrCode size={20} aria-hidden="true" />
        </Link>
        <Link href={`/wines/edit/${wineId}`} aria-label="Editează" className={iconButton}>
          <Pencil size={19} aria-hidden="true" />
        </Link>
        {confirmDelete ? (
          <Button size="sm" variant="secondary" onClick={remove} loading={pending} onBlur={() => setConfirmDelete(false)} icon={<Trash2 size={16} aria-hidden="true" />}>
            Ștergi vinul?
          </Button>
        ) : (
          <button type="button" onClick={remove} aria-label="Șterge vinul" className={iconButton}>
            <Trash2 size={19} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
