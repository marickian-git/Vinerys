'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { consumeWine } from '@/utils/actions';
import { consumeOrQueue } from '@/utils/offline';
import { useCellar } from '@/components/nav/CellarContext';

// CELLAR-002: după scanarea QR-ului, deschiderea sticlei e un singur tap (scanarea e deja confirmarea)
export default function QuickConsume({ wineId, quantity }: { wineId: string; quantity: number }) {
  const t = useTranslations('bottle');
  const to = useTranslations('offline');
  const [remaining, setRemaining] = useState(quantity);
  const [state, setState] = useState('idle'); // idle | saving | done | error
  const [error, setError] = useState('');
  const { canEdit } = useCellar();

  const consume = async () => {
    setState('saving');
    const result: { error?: string; [field: string]: any } = await consumeOrQueue(wineId, consumeWine).catch(() => ({ error: t('networkError') }));
    if (result?.queued) {
      toast.success(to('queued'));
      setState('idle');
      return;
    }
    if (result?.success) {
      setRemaining(result.remaining);
      setState('done');
    } else {
      setError(result?.error || t('saveError'));
      setState('error');
    }
  };

  if (state === 'done') {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="font-display text-2xl [font-weight:var(--display-weight)]">
          {t('cheers', { remaining })}
        </p>
        <Button size="lg" href={`/wines/${wineId}#jurnal`}>{t('note')}</Button>
      </div>
    );
  }
  if (!canEdit) return null;
  if (remaining <= 0) return <p className="text-[15px] text-muted">{t('none')}</p>;
  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" onClick={consume} loading={state === 'saving'}>{state === 'saving' ? t('saving') : t('open')}</Button>
      <span className="text-[13px] text-muted">{t('inCellar', { count: remaining })}</span>
      {state === 'error' && <p role="alert" className="text-sm font-semibold text-urgent">{error}</p>}
    </div>
  );
}
