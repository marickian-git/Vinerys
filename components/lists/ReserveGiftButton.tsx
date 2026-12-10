'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { cx, focusRing } from '@/components/ui/cx';
import { reserveGift } from '@/utils/actions';

export default function ReserveGiftButton({ shareId, itemId, reserved }: { shareId: string; itemId: string; reserved: boolean }) {
  const t = useTranslations('lists.gift');
  const [state, setState] = useState(reserved ? 'reserved' : 'idle');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  if (state === 'reserved') return <Badge tone="accent">{t('reserved')}</Badge>;
  if (state === 'mine') return <span role="status" className="text-sm font-semibold">{t('mine')}</span>;
  if (state === 'idle') return <Button size="sm" onClick={() => setState('form')}>{t('give')}</Button>;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await reserveGift(shareId, itemId, name);
    if (result.error) {
      setError(result.error);
      if (result.code === 'ALREADY_RESERVED') setState('reserved');
      return;
    }
    setState('mine');
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <label htmlFor={`reserve-${itemId}`} className="sr-only">{t('yourName')}</label>
      <input
        id={`reserve-${itemId}`} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('yourName')} maxLength={60}
        className={cx('min-h-11 w-44 rounded-control border border-[var(--field-border)] bg-inset px-3 text-sm text-fg placeholder:text-muted', focusRing)}
      />
      <Button type="submit" size="sm">{t('reserve')}</Button>
      {error && <span role="alert" className="basis-full text-[13px] font-semibold text-urgent">{error}</span>}
    </form>
  );
}
