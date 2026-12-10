'use client';

import { useState, useTransition } from 'react';
import { Check, Copy, ExternalLink, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import { cx, focusRing } from '@/components/ui/cx';
import { regenerateShareLink, setCollectionSharing } from '@/utils/actions';

export default function ShareLinkSection({ initialUrl, initialEnabled }: { initialUrl: string | null; initialEnabled: boolean }) {
  const t = useTranslations('settings.share');
  const [copied, setCopied] = useState(false);
  const [enabled, setEnabled] = useState(Boolean(initialEnabled));
  const [shareUrl, setShareUrl] = useState(initialUrl);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [pending, startTransition] = useTransition();

  const copy = async () => {
    try {
      if (!shareUrl) return;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success(t('copied'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('copyError'));
    }
  };

  const toggle = () => startTransition(async () => {
    try {
      const res = await setCollectionSharing(!enabled);
      setEnabled(res.enabled);
      setShareUrl(res.shareUrl);
      toast.success(res.enabled ? t('public') : t('private'));
    } catch {
      toast.error(t('toggleError'));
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
        toast.success(t('regenerated'));
      } catch {
        toast.error(t('regenerateError'));
      }
    });
  };

  return (
    <div className="flex flex-col gap-3 font-body">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">{enabled ? t('public') : t('private')}</span>
        <button
          type="button" role="switch" aria-checked={enabled} aria-label={t('switch')} onClick={toggle} disabled={pending}
          className={cx('relative h-7 w-12 shrink-0 rounded-pill border border-border transition disabled:opacity-60', enabled ? 'bg-primary' : 'bg-track', focusRing)}
        >
          <span aria-hidden="true" className={cx('absolute top-0.5 size-[22px] rounded-full bg-fg shadow transition-[left]', enabled ? 'left-[22px] bg-on-primary' : 'left-0.5')} />
        </button>
      </div>

      {enabled && shareUrl ? (
        <>
          <div className="flex flex-wrap gap-2">
            <label htmlFor="share-link" className="sr-only">{t('link')}</label>
            <input
              id="share-link" readOnly value={shareUrl} onFocus={(e) => e.target.select()} title={shareUrl}
              className={cx('min-h-11 min-w-0 flex-1 basis-60 rounded-control border border-[var(--field-border)] bg-inset px-3 text-[13px] text-muted', focusRing)}
            />
            <Button size="sm" variant="secondary" onClick={copy} icon={copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}>
              {copied ? t('copiedShort') : t('copy')}
            </Button>
            <a
              href={shareUrl} target="_blank" rel="noopener noreferrer" aria-label={t('open')}
              className={cx('flex size-11 items-center justify-center rounded-pill border border-border bg-surface hover:bg-chip', focusRing)}
            >
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          </div>
          <Button
            size="sm" variant={confirmRegen ? 'secondary' : 'ghost'} className="self-start" onClick={regenerate} disabled={pending}
            icon={<RefreshCw size={16} aria-hidden="true" />}
          >
            {confirmRegen ? t('confirmRegenerate') : t('regenerate')}
          </Button>
          <p className="text-[13px] text-muted">{t('publicHint')}</p>
        </>
      ) : (
        <p className="text-[13px] text-muted">{t('privateHint')}</p>
      )}
    </div>
  );
}
