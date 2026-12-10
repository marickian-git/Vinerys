'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { getWinePairing } from '@/utils/actions';
import type { Pairing } from '@/utils/pairing';

// HOME-003: „Ce gătesc cu el?” — 3 preparate, temperatură și decantare, din cache sau generate la cerere
// initialPairing: Json din Prisma (wine.pairing), salvat de getWinePairing cu forma Pairing
export default function WinePairing({ wineId, initialPairing = null }: { wineId: string; initialPairing?: unknown }) {
  const t = useTranslations('pairing');
  const [pairing, setPairing] = useState<Pairing | null>(initialPairing as Pairing | null);
  const [loading, setLoading] = useState(false);

  const load = async (refresh = false) => {
    setLoading(true);
    try {
      const result = await getWinePairing(wineId, { refresh });
      if (result?.error) throw new Error(result.error);
      setPairing(result.pairing);
    } catch (error: any) {
      toast.error(error.message || t('error'));
    } finally {
      setLoading(false);
    }
  };

  if (!pairing) {
    return (
      <Button variant="secondary" size="sm" className="self-start" onClick={() => load(false)} loading={loading}>
        {loading ? t('thinking') : t('ask')}
      </Button>
    );
  }

  const facts = [
    pairing.servingTemperature && t('serving', { min: pairing.servingTemperature.min, max: pairing.servingTemperature.max }),
    pairing.decantMinutes > 0 ? t('decant', { minutes: pairing.decantMinutes }) : t('noDecant'),
    pairing.glass && t('glass', { glass: pairing.glass }),
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-3 font-body">
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        {pairing.dishes.map((dish) => (
          <li key={dish.name}>
            <span className="font-semibold">{dish.name}</span>
            {dish.why && <span className="block text-[13px] text-muted">{dish.why}</span>}
          </li>
        ))}
      </ol>
      <p className="text-[13px] text-muted">{facts.join(' · ')}</p>
      {pairing.tip && <p className="text-[13px] italic text-muted">{pairing.tip}</p>}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => load(true)} loading={loading}>
          {loading ? t('regenerating') : t('more')}
        </Button>
        <span className="text-xs text-muted">{t('byAi')}</span>
      </div>
    </div>
  );
}
