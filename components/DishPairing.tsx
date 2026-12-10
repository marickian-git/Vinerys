'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Camera, MapPin } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import { identifyDishFromPhoto, suggestWinesForDish } from '@/utils/actions';
import { resizeImageToBase64 } from '@/utils/imageResize';
import { wineColor } from '@/utils/wineColor';

type DishResult = Awaited<ReturnType<typeof suggestWinesForDish>>;
type DishData = Exclude<DishResult, { error: string }>;
type DishPick = DishData['results'][number];

const EXAMPLES = ['lamb', 'sarmale', 'salmon', 'carbonara', 'cheese'];

function urgencyText(urgency: number) {
  if (urgency >= 0.9) return { key: 'drinkNow', tone: 'urgent' };
  if (urgency >= 0.6) return { key: 'endingSoon', tone: 'accent' };
  return { key: 'inWindow', tone: 'neutral' };
}

function Pick({ wine, reason, match, urgency, index }: DishPick & { index: number }) {
  const t = useTranslations('dish');
  const timing = urgencyText(urgency);
  return (
    <li className="flex gap-3 rounded-card border border-border bg-surface p-4 [backdrop-filter:var(--blur)]">
      <span aria-hidden="true" className="w-2 shrink-0 rounded-full" style={{ background: wineColor(wine).hex }} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[11px] font-bold tracking-[0.08em] text-accent uppercase">{index === 0 ? t('pick') : t('option', { n: index + 1 })}</span>
          <span className="text-xs font-semibold text-muted">{t('match', { percent: Math.round(match * 100) })}</span>
        </div>
        <Link href={`/wines/${wine.id}`} className={cx('self-start rounded-control font-display text-[22px] leading-tight hover:text-[var(--link-hover)] [font-weight:var(--display-weight)]', focusRing)}>
          {wine.name}{wine.vintage ? ` ${wine.vintage}` : ''}
        </Link>
        {reason && <p className="text-[15px] leading-relaxed">{reason}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={timing.tone} dot>{t(timing.key)}</Badge>
          {wine.cellarLocation && (
            <span className="inline-flex items-center gap-1 text-xs text-muted"><MapPin size={13} aria-hidden="true" />{wine.cellarLocation}</span>
          )}
        </div>
      </div>
    </li>
  );
}

// HOME-004: „Ce gătesc azi?” → top 3 sticle din pivniță, cu explicație
export default function DishPairing() {
  const t = useTranslations('dish');
  const [dish, setDish] = useState('');
  const [state, setState] = useState<{ loading: boolean; data: DishData | null; error: string | null }>({ loading: false, data: null, error: null });
  const [photo, setPhoto] = useState({ loading: false, dish: null });

  const ask = async (value?: string) => {
    const text = (value ?? dish).trim();
    if (!text) return;
    setDish(text);
    setState({ loading: true, data: null, error: null });
    const result: DishResult = await suggestWinesForDish(text).catch(() => ({ error: t('networkError') }));
    if ('error' in result && result.error) setState({ loading: false, data: null, error: result.error });
    else setState({ loading: false, data: result as DishData, error: null });
  };

  // AI-003: poza farfuriei → felul recunoscut (editabil în câmp) → aceleași sugestii ca la text
  const fromPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhoto({ loading: true, dish: null });
    setState({ loading: false, data: null, error: null });
    const result = await resizeImageToBase64(file)
      .then(({ base64, mimeType }) => identifyDishFromPhoto(base64, mimeType))
      .catch(() => ({ error: t('photoError') }));
    setPhoto({ loading: false, dish: result.dish ?? null });
    if (result.error) return setState({ loading: false, data: null, error: result.error });
    ask(result.dish);
  };

  return (
    <div className="flex flex-col gap-5 font-body">
      <Card className="flex flex-col gap-3">
        <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex flex-wrap gap-2">
          <label htmlFor="dish" className="sr-only">{t('label')}</label>
          <input
            id="dish" value={dish} onChange={(e) => setDish(e.target.value)} placeholder={t('placeholder')} maxLength={200}
            className={cx('min-h-12 min-w-0 flex-1 basis-60 rounded-control border border-[var(--field-border)] bg-inset px-4 text-[15px] text-fg placeholder:text-muted', focusRing)}
          />
          <Button type="submit" loading={state.loading}>{state.loading ? t('searching') : t('ask')}</Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className={cx(
              'relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border border-dashed border-border px-4 text-[13px] font-semibold hover:bg-chip',
              'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
              photo.loading && 'cursor-wait',
            )}
          >
            <Camera size={16} aria-hidden="true" />{photo.loading ? t('lookingAtPlate') : t('photo')}
            <input type="file" accept="image/*" capture="environment" onChange={fromPhoto} disabled={photo.loading} aria-label={t('photo')} className="absolute size-px opacity-0" />
          </label>
          {EXAMPLES.map((id) => t(`examples.${id}`)).map((example) => (
            <button
              key={example} type="button" onClick={() => ask(example)}
              className={cx('min-h-11 rounded-pill border border-border bg-surface px-3.5 text-[13px] font-semibold hover:bg-chip sm:min-h-9', focusRing)}
            >
              {example}
            </button>
          ))}
        </div>
        {photo.dish && (
          <p role="status" className="text-sm">{t.rich('recognised', { dish: photo.dish, strong: (chunks) => <strong className="font-semibold">{chunks}</strong> })}</p>
        )}
      </Card>

      {state.error && <p role="alert" className="text-[15px] font-semibold text-urgent">{state.error}</p>}
      {state.data && (
        <section aria-live="polite" className="flex flex-col gap-3">
          {state.data.results.length === 0 ? (
            <p className="text-[15px]">
              {t('none', { dish: state.data.dish })}{state.data.source === 'saved' && t('noneSaved')}
            </p>
          ) : (
            <ol className="flex flex-col gap-3">
              {state.data.results.map((result, index) => <Pick key={result.wine.id} {...result} index={index} />)}
            </ol>
          )}
          <p className="text-xs text-muted">
            {state.data.source === 'ai' ? t('byAi') : t('bySaved')}
            {state.data.aiUnavailable && ` ${state.data.aiUnavailable}`}
          </p>
        </section>
      )}
    </div>
  );
}
