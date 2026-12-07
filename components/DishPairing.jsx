'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Camera, MapPin } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import { identifyDishFromPhoto, suggestWinesForDish } from '@/utils/actions';
import { resizeImageToBase64 } from '@/utils/imageResize';
import { wineColor } from '@/utils/wineColor';

const EXAMPLES = ['Miel la cuptor cu rozmarin', 'Sarmale cu mămăligă', 'Somon la grătar', 'Paste carbonara', 'Brânzeturi maturate'];

function urgencyText(urgency) {
  if (urgency >= 0.9) return { label: 'de băut acum', tone: 'urgent' };
  if (urgency >= 0.6) return { label: 'spre finalul ferestrei', tone: 'accent' };
  return { label: 'în fereastră', tone: 'neutral' };
}

function Pick({ wine, reason, match, urgency, index }) {
  const timing = urgencyText(urgency);
  return (
    <li className="flex gap-3 rounded-card border border-border bg-surface p-4 [backdrop-filter:var(--blur)]">
      <span aria-hidden="true" className="w-2 shrink-0 rounded-full" style={{ background: wineColor(wine).hex }} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[11px] font-bold tracking-[0.08em] text-accent uppercase">{index === 0 ? 'Recomandarea' : `Varianta ${index + 1}`}</span>
          <span className="text-xs font-semibold text-muted">Potrivire {Math.round(match * 100)}%</span>
        </div>
        <Link href={`/wines/${wine.id}`} className={cx('self-start rounded-control font-display text-[22px] leading-tight hover:text-[var(--link-hover)] [font-weight:var(--display-weight)]', focusRing)}>
          {wine.name}{wine.vintage ? ` ${wine.vintage}` : ''}
        </Link>
        {reason && <p className="text-[15px] leading-relaxed">{reason}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={timing.tone} dot>{timing.label}</Badge>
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
  const [dish, setDish] = useState('');
  const [state, setState] = useState({ loading: false, data: null, error: null });
  const [photo, setPhoto] = useState({ loading: false, dish: null });

  const ask = async (value) => {
    const text = (value ?? dish).trim();
    if (!text) return;
    setDish(text);
    setState({ loading: true, data: null, error: null });
    const result = await suggestWinesForDish(text).catch(() => ({ error: 'Eroare de rețea' }));
    setState({ loading: false, data: result.error ? null : result, error: result.error ?? null });
  };

  // AI-003: poza farfuriei → felul recunoscut (editabil în câmp) → aceleași sugestii ca la text
  const fromPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhoto({ loading: true, dish: null });
    setState({ loading: false, data: null, error: null });
    const result = await resizeImageToBase64(file)
      .then(({ base64, mimeType }) => identifyDishFromPhoto(base64, mimeType))
      .catch(() => ({ error: 'Nu am putut citi poza' }));
    setPhoto({ loading: false, dish: result.dish ?? null });
    if (result.error) return setState({ loading: false, data: null, error: result.error });
    ask(result.dish);
  };

  return (
    <div className="flex flex-col gap-5 font-body">
      <Card className="flex flex-col gap-3">
        <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex flex-wrap gap-2">
          <label htmlFor="dish" className="sr-only">Ce gătești?</label>
          <input
            id="dish" value={dish} onChange={(e) => setDish(e.target.value)} placeholder="ex. miel la cuptor cu rozmarin" maxLength={200}
            className={cx('min-h-12 min-w-0 flex-1 basis-60 rounded-control border border-[var(--field-border)] bg-inset px-4 text-[15px] text-fg placeholder:text-muted', focusRing)}
          />
          <Button type="submit" loading={state.loading}>{state.loading ? 'Caut…' : 'Ce vin deschid?'}</Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className={cx(
              'relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border border-dashed border-border px-4 text-[13px] font-semibold hover:bg-chip',
              'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
              photo.loading && 'cursor-wait',
            )}
          >
            <Camera size={16} aria-hidden="true" />{photo.loading ? 'Mă uit la farfurie…' : 'Fotografiază mâncarea'}
            <input type="file" accept="image/*" capture="environment" onChange={fromPhoto} disabled={photo.loading} aria-label="Fotografiază mâncarea" className="absolute size-px opacity-0" />
          </label>
          {EXAMPLES.map((example) => (
            <button
              key={example} type="button" onClick={() => ask(example)}
              className={cx('min-h-11 rounded-pill border border-border bg-surface px-3.5 text-[13px] font-semibold hover:bg-chip sm:min-h-9', focusRing)}
            >
              {example}
            </button>
          ))}
        </div>
        {photo.dish && (
          <p role="status" className="text-sm">Am recunoscut: <strong className="font-semibold">{photo.dish}</strong>. Dacă nu e corect, scrie felul de mâncare mai sus.</p>
        )}
      </Card>

      {state.error && <p role="alert" className="text-[15px] font-semibold text-urgent">{state.error}</p>}
      {state.data && (
        <section aria-live="polite" className="flex flex-col gap-3">
          {state.data.results.length === 0 ? (
            <p className="text-[15px]">
              Nu am găsit în pivniță un vin potrivit pentru „{state.data.dish}”.{state.data.source === 'saved' && ' Cu un agent AI configurat, sugestiile sunt mai bune.'}
            </p>
          ) : (
            <ol className="flex flex-col gap-3">
              {state.data.results.map((result, index) => <Pick key={result.wine.id} {...result} index={index} />)}
            </ol>
          )}
          <p className="text-xs text-muted">
            {state.data.source === 'ai' ? 'Generat de AI, doar din vinurile tale.' : 'Pe baza asocierilor salvate pe vinuri.'}
            {state.data.aiUnavailable && ` ${state.data.aiUnavailable}`}
          </p>
        </section>
      )}
    </div>
  );
}
