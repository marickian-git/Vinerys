'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { cx, focusRing } from '@/components/ui/cx';
import { restockWine } from '@/utils/actions';

// INT-003: apare când s-a terminat un vin care ți-a plăcut
export default function ReorderCard({ wineId, links }) {
  const router = useRouter();
  const [quantity, setQuantity] = useState('6');
  const [price, setPrice] = useState('');
  const [saving, setSaving] = useState(false);

  const restock = async (event) => {
    event.preventDefault();
    setSaving(true);
    const result = await restockWine(wineId, { quantity, purchasePrice: price });
    setSaving(false);
    if (result?.error) return toast.error(result.error);
    toast.success('Vinul e din nou în pivniță');
    router.refresh();
  };

  const field = cx('min-h-11 w-28 rounded-control border border-[var(--field-border)] bg-inset px-3 text-[15px] text-fg', focusRing);
  return (
    <div className="flex flex-col gap-3 font-body">
      <p className="text-[15px]">Ți-a plăcut și s-a terminat. Îl cumperi din nou?</p>
      <div className="flex flex-wrap gap-2">
        {links.map((link) => (
          <a
            key={link.label} href={link.url} target="_blank" rel="noopener noreferrer"
            className={cx('inline-flex min-h-11 items-center gap-1 rounded-pill border border-border bg-surface px-4 text-[13px] font-semibold hover:bg-chip', focusRing)}
          >
            {link.label} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        ))}
      </div>
      <form onSubmit={restock} className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Sticle cumpărate
          <input type="number" min="1" max="500" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Preț / sticlă (opțional)
          <input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className={field} />
        </label>
        <Button type="submit" size="sm" loading={saving}>{saving ? 'Se salvează…' : 'L-am cumpărat din nou'}</Button>
      </form>
    </div>
  );
}
