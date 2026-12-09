'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { consumeWine } from '@/utils/actions';
import { useCellar } from '@/components/nav/CellarContext';

// „Deschide sticla” cu confirmare (al doilea tap), ca pe Acasă și în detaliul din Pivniță
export default function OpenBottle({ wineId, quantity, className }) {
  const t = useTranslations('wine');
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const { canEdit } = useCellar();

  const open = () => {
    if (!confirming) return setConfirming(true);
    startTransition(async () => {
      const result = await consumeWine(wineId, 1);
      setConfirming(false);
      if (result?.error) return toast.error(result.error);
      toast.success(result.remaining ? t('cheersLeft', { count: result.remaining }) : t('cheersLast'));
      router.refresh();
    });
  };

  if (!canEdit) return null;
  return (
    <Button onClick={open} loading={pending} onBlur={() => setConfirming(false)} className={className}>
      {confirming ? t('confirm', { count: quantity - 1 }) : t('open')}
    </Button>
  );
}
