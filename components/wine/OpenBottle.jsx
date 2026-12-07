'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { consumeWine } from '@/utils/actions';

// „Deschide sticla” cu confirmare (al doilea tap), ca pe Acasă și în detaliul din Pivniță
export default function OpenBottle({ wineId, quantity, className }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const open = () => {
    if (!confirming) return setConfirming(true);
    startTransition(async () => {
      const result = await consumeWine(wineId, 1);
      setConfirming(false);
      if (result?.error) return toast.error(result.error);
      toast.success(result.remaining ? `Noroc! Mai ai ${result.remaining}.` : 'Noroc! A fost ultima sticlă.');
      router.refresh();
    });
  };

  return (
    <Button onClick={open} loading={pending} onBlur={() => setConfirming(false)} className={className}>
      {confirming ? `Confirmi? Rămân ${quantity - 1}` : 'Deschide sticla'}
    </Button>
  );
}
