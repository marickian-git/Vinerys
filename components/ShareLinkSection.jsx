'use client';

import { useState, useTransition } from 'react';
import { Check, Copy, ExternalLink, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { cx, focusRing } from '@/components/ui/cx';
import { regenerateShareLink, setCollectionSharing } from '@/utils/actions';

export default function ShareLinkSection({ initialUrl, initialEnabled }) {
  const [copied, setCopied] = useState(false);
  const [enabled, setEnabled] = useState(Boolean(initialEnabled));
  const [shareUrl, setShareUrl] = useState(initialUrl);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [pending, startTransition] = useTransition();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success('Link copiat!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Nu s-a putut copia');
    }
  };

  const toggle = () => startTransition(async () => {
    try {
      const res = await setCollectionSharing(!enabled);
      setEnabled(res.enabled);
      setShareUrl(res.shareUrl);
      toast.success(res.enabled ? 'Colecția este publică' : 'Colecția este privată');
    } catch {
      toast.error('Nu s-a putut actualiza partajarea');
    }
  });

  const regenerate = () => {
    if (!confirmRegen) {
      setConfirmRegen(true);
      setTimeout(() => setConfirmRegen(false), 3000);
      return;
    }
    setConfirmRegen(false);
    startTransition(async () => {
      try {
        const res = await regenerateShareLink();
        setShareUrl(res.shareUrl);
        toast.success('Link nou generat. Cel vechi nu mai funcționează.');
      } catch {
        toast.error('Nu s-a putut genera linkul');
      }
    });
  };

  return (
    <div className="flex flex-col gap-3 font-body">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">{enabled ? 'Colecția este publică' : 'Colecția este privată'}</span>
        <button
          type="button" role="switch" aria-checked={enabled} aria-label="Colecție publică" onClick={toggle} disabled={pending}
          className={cx('relative h-7 w-12 shrink-0 rounded-pill border border-border transition disabled:opacity-60', enabled ? 'bg-primary' : 'bg-track', focusRing)}
        >
          <span aria-hidden="true" className={cx('absolute top-0.5 size-[22px] rounded-full bg-fg shadow transition-[left]', enabled ? 'left-[22px] bg-on-primary' : 'left-0.5')} />
        </button>
      </div>

      {enabled && shareUrl ? (
        <>
          <div className="flex flex-wrap gap-2">
            <label htmlFor="share-link" className="sr-only">Linkul public</label>
            <input
              id="share-link" readOnly value={shareUrl} onFocus={(e) => e.target.select()} title={shareUrl}
              className={cx('min-h-11 min-w-0 flex-1 basis-60 rounded-control border border-[var(--field-border)] bg-inset px-3 text-[13px] text-muted', focusRing)}
            />
            <Button size="sm" variant="secondary" onClick={copy} icon={copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}>
              {copied ? 'Copiat' : 'Copiază'}
            </Button>
            <a
              href={shareUrl} target="_blank" rel="noopener noreferrer" aria-label="Deschide colecția publică"
              className={cx('flex size-11 items-center justify-center rounded-pill border border-border bg-surface hover:bg-chip', focusRing)}
            >
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          </div>
          <Button
            size="sm" variant={confirmRegen ? 'secondary' : 'ghost'} className="self-start" onClick={regenerate} disabled={pending}
            icon={<RefreshCw size={16} aria-hidden="true" />}
          >
            {confirmRegen ? 'Sigur? Linkul vechi nu va mai funcționa' : 'Generează link nou'}
          </Button>
          <p className="text-[13px] text-muted">Oricine cu acest link poate vedea vinurile din pivniță (fără prețuri sau locații).</p>
        </>
      ) : (
        <p className="text-[13px] text-muted">Activează pentru a primi un link public către colecția ta. Prețurile și locațiile rămân private.</p>
      )}
    </div>
  );
}
