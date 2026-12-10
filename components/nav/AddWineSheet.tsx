'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Camera, Images, PenLine, ReceiptText, type LucideIcon } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { cx, focusRing } from '@/components/ui/cx';

const OPTION = cx(
  'flex min-h-16 w-full items-center gap-3 rounded-control border border-border bg-surface px-4 py-3 text-left text-fg transition hover:bg-chip',
  focusRing,
);

function OptionBody({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint: string }) {
  return (
    <>
      <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-control bg-chip text-accent">
        <Icon size={20} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[15px] font-semibold">{title}</span>
        <span className="text-[13px] text-muted">{hint}</span>
      </span>
    </>
  );
}

// Butonul central din meniu (și „Adaugă o sticlă” pe desktop): poză de etichetă sau formular
export default function AddWineSheet({ open, onClose, onCamera, onGallery }: { open: boolean; onClose: () => void; onCamera: () => void; onGallery: () => void }) {
  const t = useTranslations('addSheet');
  const pick = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('title')} description={t('description')}>
      <ul className="flex flex-col gap-2">
        <li>
          <button type="button" className={OPTION} onClick={pick(onCamera)}>
            <OptionBody icon={Camera} title={t('camera')} hint={t('cameraHint')} />
          </button>
        </li>
        <li>
          <button type="button" className={OPTION} onClick={pick(onGallery)}>
            <OptionBody icon={Images} title={t('gallery')} hint={t('galleryHint')} />
          </button>
        </li>
        <li>
          <Link href="/wines/receipt" className={OPTION} onClick={onClose}>
            <OptionBody icon={ReceiptText} title={t('receipt')} hint={t('receiptHint')} />
          </Link>
        </li>
        <li>
          <Link href="/wines/add" className={OPTION} onClick={onClose}>
            <OptionBody icon={PenLine} title={t('manual')} hint={t('manualHint')} />
          </Link>
        </li>
      </ul>
    </Sheet>
  );
}
