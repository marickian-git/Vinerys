'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Camera, ReceiptText } from 'lucide-react';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import ReceiptScan from '@/components/wines/ReceiptScan';
import { appPath } from '@/utils/appPath';
import { useLabelScan } from './useLabelScan';

const OPTION = cx('flex min-h-16 w-full items-center gap-3 rounded-control border border-border bg-surface px-4 py-3 text-left text-fg transition hover:bg-chip', focusRing);

// Share Target (6.1): poza trimisă din galerie, păstrată de service worker; o preluăm (și o ștergem) și alegi ce faci cu ea
export default function ShareReceiver() {
  const t = useTranslations('share');
  const { inputs, scanFile, scanning } = useLabelScan();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [mode, setMode] = useState<'receipt' | null>(null);

  useEffect(() => {
    if (!('caches' in window)) return;
    let url: string | undefined;
    (async () => {
      const cache = await caches.open('vinerys-share');
      const key = appPath('/shared-image');
      const response = await cache.match(key);
      if (!response) return;
      const blob = await response.blob();
      await cache.delete(key);
      url = URL.createObjectURL(blob);
      setPreview(url);
      setFile(new File([blob], 'shared', { type: blob.type || 'image/jpeg' }));
    })().catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, []);

  if (!file) return <p className="text-[15px] text-muted">{t('missing')}</p>;
  if (mode === 'receipt') return <ReceiptScan initialFile={file} />;

  return (
    <div className="flex flex-col gap-4 font-body">
      {inputs}
      {preview && (
        <Card padding="sm" className="self-start">
          <img src={preview} alt={t('preview')} className="max-h-64 rounded-control object-contain" />
        </Card>
      )}
      <ul className="flex max-w-md flex-col gap-2">
        <li>
          <button type="button" className={OPTION} onClick={() => scanFile(file)} disabled={scanning}>
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-control bg-chip text-accent"><Camera size={20} /></span>
            <span className="flex flex-col"><span className="text-[15px] font-semibold">{t('label')}</span><span className="text-[13px] text-muted">{t('labelHint')}</span></span>
          </button>
        </li>
        <li>
          <button type="button" className={OPTION} onClick={() => setMode('receipt')}>
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-control bg-chip text-accent"><ReceiptText size={20} /></span>
            <span className="flex flex-col"><span className="text-[15px] font-semibold">{t('receipt')}</span><span className="text-[13px] text-muted">{t('receiptHint')}</span></span>
          </button>
        </li>
      </ul>
    </div>
  );
}
