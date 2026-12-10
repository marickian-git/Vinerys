'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import { restockWine } from '@/utils/actions';
import { useCellar } from '@/components/nav/CellarContext';
import { formatMoney } from '@/utils/currency';
import type { WineLot } from '@prisma/client';

// DATA-002 (#30): loturile de cumpărare ale vinului (de unde, când, cu cât, câte au rămas) + „Am mai cumpărat”
export default function PurchaseLots({ wineId, lots }: { wineId: string; lots: WineLot[] }) {
  const t = useTranslations('lots');
  const format = useFormatter();
  const router = useRouter();
  const { canEdit } = useCellar();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ quantity: '6', purchasePrice: '', source: '' });
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const result = await restockWine(wineId, form);
    setSaving(false);
    if (result?.error) return toast.error(result.error);
    toast.success(t('added'));
    setOpen(false);
    setForm({ quantity: '6', purchasePrice: '', source: '' });
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-3 font-body">
      {lots.length > 0 && (
        <ul className="flex flex-col">
          {lots.map((lot) => (
            <li key={lot.id} className="flex min-h-11 flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-hairline py-2 text-sm last:border-0">
              <span className="font-semibold">
                {lot.purchaseDate ? format.dateTime(new Date(lot.purchaseDate), { day: 'numeric', month: 'short', year: 'numeric' }) : t('unknownDate')}
              </span>
              {lot.source && <span className="text-muted">{lot.source}</span>}
              <span className="ml-auto text-muted">
                {lot.quantity > 0 ? t('remaining', { left: lot.quantity, total: lot.initialQuantity }) : t('finished')}
                {lot.purchasePrice != null && ` · ${t('perBottle', { price: formatMoney(lot.purchasePrice, lot.currency) })}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!canEdit ? null : open ? (
        <form onSubmit={save} className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <TextField label={t('bottles')} type="number" min="1" max="500" required value={form.quantity} onChange={set('quantity')} />
            <TextField label={t('price')} type="number" min="0" step="0.01" value={form.purchasePrice} onChange={set('purchasePrice')} />
          </div>
          <TextField label={t('source')} placeholder={t('sourcePlaceholder')} maxLength={120} value={form.source} onChange={set('source')} />
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t('cancel')}</Button>
            <Button type="submit" loading={saving}>{saving ? t('saving') : t('save')}</Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" size="sm" className="self-start" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setOpen(true)}>{t('add')}</Button>
      )}
    </div>
  );
}
