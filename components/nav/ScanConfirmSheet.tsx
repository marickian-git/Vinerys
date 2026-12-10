'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ChevronDown, Info, Minus, Plus, TriangleAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import Sheet from '@/components/ui/Sheet';
import TextField from '@/components/ui/TextField';
import { cx, focusRing } from '@/components/ui/cx';
import { prepareScanAdd, quickAddWine, restockWine } from '@/utils/actions';
import type { LabelScan } from './useLabelScan';

type ScanContext = Awaited<ReturnType<typeof prepareScanAdd>> & { loaded: boolean };
import { appPath } from '@/utils/appPath';
import { LOW_CONFIDENCE, scanDetails, scanSummary, scanToFormParams, scanToWine } from '@/utils/scanResult';

const MAX_BOTTLES = 24;
const stepButton = cx('flex size-11 items-center justify-center rounded-pill text-fg hover:bg-chip disabled:opacity-40', focusRing);

// Poza etichetei rămâne pe vin; fără stocare (ex. MinIO oprit) vinul se adaugă oricum, fără poză
async function uploadLabel(file: File) {
  try {
    const form = new FormData();
    form.append('file', file);
    form.append('folder', 'wines');
    const response = await fetch(appPath('/api/upload'), { method: 'POST', body: form });
    const data = await response.json();
    return response.ok && data.success ? data.url : '';
  } catch {
    return '';
  }
}

// Ecranul de confirmare după scanare (macheta T-Scanare, DESIGN-007 #95): formularul complet doar la nevoie
export default function ScanConfirmSheet({ scan, onClose }: { scan: LabelScan | null; onClose: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const [count, setCount] = useState(1);
  const [zone, setZone] = useState('');
  const [context, setContext] = useState<ScanContext>({ existing: null, zones: [], loaded: false });
  const [pending, startTransition] = useTransition();
  const data = scan?.body?.data;
  const summary = scan ? scanSummary(scan.body) : null;
  const details = scan ? scanDetails(data) : [];
  const canQuickAdd = Boolean(data?.name?.toString().trim());
  const existing = context.existing;
  const lowConfidence = summary?.confidence !== null && summary?.confidence !== undefined && summary.confidence < LOW_CONFIDENCE;

  // Panoul se remontează la fiecare scanare (key), deci starea pornește curată
  useEffect(() => {
    if (!scan) return undefined;
    let active = true;
    prepareScanAdd({ name: data?.name, producer: data?.producer, vintage: data?.vintage })
      .then((result) => { if (active) setContext({ ...result, loaded: true }); })
      .catch(() => { if (active) setContext({ existing: null, zones: [], loaded: true }); });
    return () => { active = false; };
  }, [scan]); // eslint-disable-line react-hooks/exhaustive-deps -- o singură verificare pe scanare

  if (!scan || !summary) return null;

  const edit = () => {
    onClose();
    router.push(`/wines/add?${scanToFormParams(data).toString()}`);
  };

  const add = () => startTransition(async () => {
    if (existing) {
      const result = await restockWine(existing.id, { quantity: count });
      if (result?.error) {
      toast.error(result.error);
      return;
    }
      toast.success(t('scan.addedTo', { count, wine: existing.name }));
      onClose();
      router.push(`/wines/${existing.id}`);
      return;
    }
    const labelImageUrl = scan.file ? await uploadLabel(scan.file) : '';
    const result = await quickAddWine(scanToWine(data, { quantity: count, cellarLocation: zone, labelImageUrl }));
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    toast.success(t('scan.added', { wine: result.name ?? '' }));
    onClose();
    router.push(`/wines/${result.id}`);
  });

  // Tipul vine din wineType.*, fereastra din scan.*; restul sunt date citite de AI
  const detailValue = (detail: ReturnType<typeof scanDetails>[number]) => {
    if (!detail.valueMessage) return detail.value;
    if (detail.valueMessage.key === 'type') return t(`wineType.${detail.valueMessage.values.type}`);
    return t(`scan.${detail.valueMessage.key}`, detail.valueMessage.values);
  };
  const cta = existing ? t('scan.addTo', { count }) : t('scan.add', { count });
  const subtitle = [
    t(`wineType.${summary.subtitleParts.type}`), summary.subtitleParts.vintage, summary.subtitleParts.place,
  ].filter(Boolean).join(' · ');

  return (
    <Sheet
      open
      onClose={onClose}
      title={summary.title === 'Vin necunoscut' ? t('scan.unknownWine') : summary.title}
      description={subtitle || undefined}
      footer={canQuickAdd ? (
        <>
          <Button className="flex-1" onClick={add} loading={pending} disabled={!context.loaded}>{cta}</Button>
          <Button variant="secondary" onClick={edit}>{t('scan.edit')}</Button>
        </>
      ) : (
        <Button className="flex-1" onClick={edit}>{t('scan.fillForm')}</Button>
      )}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          {scan.preview && <img src={scan.preview} alt={t('scan.photo')} className="h-24 w-[72px] shrink-0 rounded-control border border-border object-cover" />}
          <div className="flex min-w-0 flex-col gap-1.5">
            {summary.agreement && (
              <span className="flex items-center gap-2 text-[13px] font-semibold text-muted">
                {summary.agents.total > 1 && (
                  <span aria-hidden="true" className="flex gap-0.5">
                    {Array.from({ length: summary.agents.total }, (_, i) => (
                      <span key={i} className={cx('size-2 rounded-full', i < summary.agents.agreed ? 'bg-accent' : 'bg-track')} />
                    ))}
                  </span>
                )}
                {summary.agreementMessage && t(`scan.agreement.${summary.agreementMessage.key}`, summary.agreementMessage.values)}
              </span>
            )}
            {lowConfidence && (
              <span className="flex items-start gap-1.5 text-[13px]">
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-urgent" />
                {t('scan.lowConfidence')}
              </span>
            )}
          </div>
        </div>

        {!canQuickAdd && (
          <p className="text-[15px]">{t('scan.noName')}</p>
        )}

        {existing && (
          <Card padding="sm" className="flex items-start gap-2 text-sm" style={{ borderColor: 'var(--accent)' }}>
            <Info size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
            <span>
              {existing.status === 'IN_CELLAR'
                ? t('scan.existing', { zone: existing.cellarLocation || 'none', count: existing.quantity })
                : t('scan.existingPast')}{' '}
              <Link href={`/wines/${existing.id}`} onClick={onClose} className={cx('rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>
                {t('scan.openExisting')}
              </Link>
            </span>
          </Card>
        )}

        {summary.facts.length > 0 && (
          <dl className={cx('grid gap-2', summary.facts.length === 1 ? 'grid-cols-1' : summary.facts.length === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
            {summary.facts.map((fact) => (
              <Card key={fact.id} variant="inset" padding="sm">
                <dt className="text-xs text-muted">{t(`scan.fact.${fact.id}`)}</dt>
                <dd className="truncate text-sm font-semibold">{fact.valueMessage ? t(`scan.${fact.valueMessage.key}`, fact.valueMessage.values) : fact.value}</dd>
              </Card>
            ))}
          </dl>
        )}

        {/* Tot ce a citit AI-ul, înainte să adaugi: soiuri, arome, asocieri, note */}
        {details.length > 0 && (
          <details className="group rounded-control border border-border bg-inset">
            <summary className={cx('flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-control px-4 text-[15px] font-semibold [&::-webkit-details-marker]:hidden', focusRing)}>
              {t('scan.showDetails')}
              <ChevronDown size={18} aria-hidden="true" className="shrink-0 transition group-open:rotate-180" />
            </summary>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 px-4 pb-4 text-sm">
              {details.map((detail) => (
                <div key={detail.id} className="contents">
                  <dt className="text-muted">{t(`scan.detail.${detail.id}`)}</dt>
                  <dd className="whitespace-pre-line">{detailValue(detail)}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}

        {canQuickAdd && (
          <>
            <div className="flex items-center justify-between gap-3">
              <span id="scan-count-label" className="text-[15px] font-semibold">{t('scan.howMany')}</span>
              <div role="group" aria-labelledby="scan-count-label" className="flex items-center gap-1 rounded-pill border border-border bg-surface p-0.5">
                <button type="button" aria-label={t('scan.fewer')} className={stepButton} disabled={count <= 1} onClick={() => setCount((n) => Math.max(1, n - 1))}>
                  <Minus size={18} aria-hidden="true" />
                </button>
                <span aria-live="polite" className="min-w-7 text-center text-[17px] font-semibold">{count}</span>
                <button type="button" aria-label={t('scan.more')} className={stepButton} disabled={count >= MAX_BOTTLES} onClick={() => setCount((n) => Math.min(MAX_BOTTLES, n + 1))}>
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            {!existing && (
              <div className="flex flex-col gap-2">
                {context.zones.length > 0 && (
                  <div role="group" aria-label={t('scan.where')} className="flex flex-col gap-2">
                    <span className="text-[15px] font-semibold">{t('scan.where')}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {context.zones.map((name) => (
                        <Chip key={name} selected={zone === name} onClick={() => setZone(zone === name ? '' : name)}>{name}</Chip>
                      ))}
                    </div>
                  </div>
                )}
                <TextField
                  label={context.zones.length ? t('scan.otherZone') : t('scan.whereOptional')}
                  placeholder={t('scan.zonePlaceholder')}
                  value={context.zones.includes(zone) ? '' : zone}
                  onChange={(e) => setZone(e.target.value)}
                />
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
