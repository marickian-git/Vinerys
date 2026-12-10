'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Camera, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Select from '@/components/ui/Select';
import TextField from '@/components/ui/TextField';
import { cx, focusRing } from '@/components/ui/cx';
import { addReceiptItems, scanReceipt } from '@/utils/actions';
import { CURRENCIES } from '@/utils/currency';
import { resizeImageToBase64 } from '@/utils/imageResize';
import type { Receipt, ReceiptItem, matchCellarWine } from '@/utils/receipt';

/** Un rând al bonului în editare: vinul citit, potrivirea din pivniță, cheia rândului și dacă îl adăugăm */
type ReceiptRow = ReceiptItem & { match: ReturnType<typeof matchCellarWine>; key: number; include: boolean };
type ReceiptState = Omit<Receipt, 'items'> & { items: ReceiptRow[] };

const TYPES = ['RED', 'WHITE', 'ROSE', 'SPARKLING', 'DESSERT', 'FORTIFIED'];
const PDF_MAX_BYTES = 3 * 1024 * 1024;

const readBase64 = (file: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

// 4.7: poza bonului sau a sticlelor → lista vinurilor, editabilă → adăugate deodată (vinurile existente primesc un lot nou)
export default function ReceiptScan({ initialFile = null }: { initialFile?: File | null }) {
  const t = useTranslations('receipt');
  const tr = useTranslations();
  const router = useRouter();
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptState | null>(null);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const pdf = file.type === 'application/pdf';
    if (pdf && file.size > PDF_MAX_BYTES) return toast.error(t('pdfTooLarge'));
    setReading(true);
    // Poza se micșorează în browser; factura PDF se trimite ca atare
    const encoded = pdf ? readBase64(file).then((base64) => ({ base64, mimeType: file.type })) : resizeImageToBase64(file, { maxSize: 1600 });
    const result: { error?: string; [field: string]: any } = await encoded
      .then(({ base64, mimeType }) => scanReceipt(base64, mimeType))
      .catch(() => ({ error: t('photoError') }));
    setReading(false);
    if (result.error) return toast.error(result.error);
    const scanned = result as Omit<Receipt, 'items'> & { items: (ReceiptItem & { match: ReceiptRow['match'] })[] };
    setReceipt({ ...scanned, items: scanned.items.map((item, index) => ({ ...item, key: index, include: true })) });
  };
  const read = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    readFile(file);
  };

  // Poza primită prin Share Target se citește o singură dată, la deschidere
  const started = useRef(false);
  useEffect(() => {
    if (!initialFile || started.current) return;
    started.current = true;
    readFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const setMeta = (key: 'store' | 'date' | 'currency') => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = event.target.value;
    setReceipt((current) => (current ? { ...current, [key]: value } : current));
  };
  const setItem = (key: number, field: string, value: unknown) => setReceipt((current) => (current ? {
    ...current,
    items: current.items.map((item) => (item.key === key ? { ...item, [field]: value } : item)),
  } : current));

  const chosen = receipt?.items.filter((item) => item.include) ?? [];
  const save = async () => {
    if (!receipt) return;
    setSaving(true);
    const result: { error?: string; [field: string]: any } = await addReceiptItems({
      store: receipt.store, date: receipt.date, currency: receipt.currency,
      items: chosen.map(({ name, producer, vintage, type, quantity, unitPrice, match }) => ({ name, producer, vintage, type, quantity, unitPrice, wineId: match?.id ?? null })),
    }).catch(() => ({ error: t('networkError') }));
    setSaving(false);
    if (result.error) return toast.error(result.error);
    toast.success(t('done', { added: result.added, restocked: result.restocked, both: result.added && result.restocked ? 'yes' : 'no' }));
    router.push('/wines');
  };

  const photoButton = (
    <label
      className={cx(
        'relative inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-pill bg-primary px-5 text-[15px] font-semibold text-on-primary',
        'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
        reading && 'cursor-wait opacity-80',
      )}
    >
      <Camera size={18} aria-hidden="true" />{reading ? t('reading') : receipt ? t('again') : t('photo')}
      <input type="file" accept="image/*" capture="environment" onChange={read} disabled={reading} aria-label={t('photo')} className="absolute size-px opacity-0" />
    </label>
  );
  // Fără capture: pe telefon, capture ar deschide camera în loc de fișiere
  const pdfButton = (
    <label
      className={cx(
        'relative inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-pill border border-border bg-surface px-5 text-[15px] font-semibold text-fg hover:bg-chip',
        'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
        reading && 'cursor-wait opacity-80',
      )}
    >
      <FileText size={18} aria-hidden="true" />{t('pdf')}
      <input type="file" accept="application/pdf" onChange={read} disabled={reading} aria-label={t('pdf')} className="absolute size-px opacity-0" />
    </label>
  );

  if (!receipt) {
    return (
      <Card className="flex flex-col items-start gap-3 font-body">
        <div className="flex flex-wrap gap-2">{photoButton}{pdfButton}</div>
        <p className="text-[13px] text-muted">{t('pdfHint')}</p>
      </Card>
    );
  }

  const inline = cx('min-h-11 w-full min-w-0 rounded-control border border-[var(--field-border)] bg-inset px-3 text-[15px] text-fg', focusRing);
  return (
    <div className="flex flex-col gap-4 font-body">
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="accent">{receipt.kind === 'shelf' ? t('shelf') : t('receipt')}</Badge>
          {photoButton}
        </div>
        <p className="text-[15px]">{t('found', { count: receipt.items.length })}</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <TextField label={t('store')} value={receipt.store ?? ''} onChange={setMeta('store')} maxLength={120} />
          <TextField label={t('date')} type="date" value={receipt.date ?? ''} onChange={setMeta('date')} />
          <Select label={t('currency')} value={receipt.currency ?? ''} onChange={setMeta('currency')} options={[{ value: '', label: '—' }, ...CURRENCIES.map((c) => ({ value: c, label: c }))]} />
        </div>
      </Card>

      <ul className="flex flex-col gap-3">
        {receipt.items.map((item) => (
          <li key={item.key}>
            <Card className={cx('flex flex-col gap-3', !item.include && 'opacity-60')}>
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" checked={item.include} onChange={(event) => setItem(item.key, 'include', event.target.checked)} aria-label={t('include', { name: item.name })} className="size-5 accent-[var(--accent)]" />
                <span className="text-[13px] text-muted">{item.match ? t('existing', { name: [item.match.name, item.match.vintage].filter(Boolean).join(' ') }) : t('new')}</span>
              </label>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                <label className="col-span-2 flex flex-col gap-1 text-[13px] font-semibold sm:col-span-2">{t('name')}
                  <input value={item.name} onChange={(event) => setItem(item.key, 'name', event.target.value)} className={inline} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-semibold">{t('vintage')}
                  <input type="number" value={item.vintage ?? ''} onChange={(event) => setItem(item.key, 'vintage', event.target.value ? Number(event.target.value) : null)} className={inline} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-semibold">{t('type')}
                  <select value={item.type} onChange={(event) => setItem(item.key, 'type', event.target.value)} className={inline}>
                    {TYPES.map((type) => <option key={type} value={type}>{tr(`wineType.${type}`)}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-semibold">{t('bottles')}
                  <input type="number" min="1" max="120" value={item.quantity} onChange={(event) => setItem(item.key, 'quantity', Number(event.target.value))} className={inline} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-semibold">{t('price')}
                  <input type="number" min="0" step="0.01" value={item.unitPrice ?? ''} onChange={(event) => setItem(item.key, 'unitPrice', event.target.value ? Number(event.target.value) : null)} className={inline} />
                </label>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Button size="lg" onClick={save} loading={saving} disabled={!chosen.length} className="self-start">
        {saving ? t('saving') : t('save', { count: chosen.length })}
      </Button>
    </div>
  );
}
