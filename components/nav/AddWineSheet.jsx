'use client';

import Link from 'next/link';
import { Camera, Images, PenLine } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { cx, focusRing } from '@/components/ui/cx';

const OPTION = cx(
  'flex min-h-16 w-full items-center gap-3 rounded-control border border-border bg-surface px-4 py-3 text-left text-fg transition hover:bg-chip',
  focusRing,
);

function OptionBody({ icon: Icon, title, hint }) {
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
export default function AddWineSheet({ open, onClose, onCamera, onGallery }) {
  const pick = (action) => () => {
    onClose();
    action();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Adaugă o sticlă" description="Fotografiază eticheta și completăm noi restul.">
      <ul className="flex flex-col gap-2">
        <li>
          <button type="button" className={OPTION} onClick={pick(onCamera)}>
            <OptionBody icon={Camera} title="Fotografiază eticheta" hint="AI-ul citește producătorul, anul și soiul" />
          </button>
        </li>
        <li>
          <button type="button" className={OPTION} onClick={pick(onGallery)}>
            <OptionBody icon={Images} title="Alege din galerie" hint="O poză pe care o ai deja" />
          </button>
        </li>
        <li>
          <Link href="/wines/add" className={OPTION} onClick={onClose}>
            <OptionBody icon={PenLine} title="Completează manual" hint="Formularul complet" />
          </Link>
        </li>
      </ul>
    </Sheet>
  );
}
