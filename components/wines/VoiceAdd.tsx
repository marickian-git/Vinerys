'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Mic, Square } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Select from '@/components/ui/Select';
import TextField from '@/components/ui/TextField';
import { cx, focusRing } from '@/components/ui/cx';
import { parseWineText, quickAddWine } from '@/utils/actions';

const TYPES = ['RED', 'WHITE', 'ROSE', 'SPARKLING', 'DESSERT', 'FORTIFIED'];
const CURRENCY_OPTIONS = ['RON', 'EUR', 'USD'];

function speechRecognition() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

// AI-007: „Am luat 6 Fetească Neagră 2021 de la Davino cu 80 lei” → previzualizare editabilă → vin în pivniță
export default function VoiceAdd() {
  const t = useTranslations('voiceAdd');
  const tr = useTranslations();
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  // wine: vinul citit din frază (editabil înainte de salvare); saved: vinul creat
  const [state, setState] = useState<{ loading: boolean; wine: Record<string, any> | null; source: string | null; error: string | null; saved: Record<string, any> | null }>({ loading: false, wine: null, source: null, error: null, saved: null });
  // SpeechRecognition nu are tipuri în lib.dom (vezi types/global.d.ts)
  const recognition = useRef<any>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- API-ul există doar în browser, după hidratare
  useEffect(() => setSupported(Boolean(speechRecognition())), []);
  useEffect(() => () => recognition.current?.abort(), []);

  const parse = async (value?: string) => {
    const input = (value ?? text).trim();
    if (!input) return;
    setState({ loading: true, wine: null, source: null, error: null, saved: null });
    const result: { error?: string; [field: string]: any } = await parseWineText(input).catch(() => ({ error: t('networkError') }));
    setState({ loading: false, wine: result.wine ?? null, source: result.source ?? null, error: result.error ?? null, saved: null });
  };

  const listen = () => {
    const Recognition = speechRecognition();
    if (!Recognition) return;
    if (listening) return recognition.current?.stop();
    const rec = new Recognition();
    rec.lang = t('speechLang');
    rec.interimResults = true;
    // Evenimentele SpeechRecognition nu au tipuri în lib.dom
    rec.onresult = (event: any) => {
      const transcript = Array.from(event.results as ArrayLike<any>).map((r) => r[0].transcript).join(' ');
      setText(transcript);
      if (event.results[event.results.length - 1].isFinal) parse(transcript);
    };
    rec.onerror = (event: any) => setState((s) => ({ ...s, error: event.error === 'not-allowed' ? t('micDenied') : t('notHeard') }));
    rec.onend = () => setListening(false);
    recognition.current = rec;
    setListening(true);
    rec.start();
  };

  const update = (field: string, value: unknown) => setState((s) => ({ ...s, wine: { ...s.wine, [field]: value } }));

  const save = async () => {
    if (!state.wine) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    const wine = { ...state.wine, vintage: state.wine.vintage || undefined, purchasePrice: state.wine.purchasePrice === '' ? undefined : state.wine.purchasePrice };
    const result: { error?: string; [field: string]: any } = await quickAddWine(wine).catch(() => ({ error: t('networkError') }));
    if (result.error) {
      const error = result.error;
      setState((s) => ({ ...s, loading: false, error }));
      return;
    }
    setText('');
    setState({ loading: false, wine: null, source: null, error: null, saved: result });
  };

  const wine = state.wine;

  return (
    <Card as="section" aria-labelledby="voice-add-title" className="flex flex-col gap-4 font-body text-fg">
      <div className="flex flex-col gap-1">
        <h2 id="voice-add-title" className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{t('title')}</h2>
        <p className="text-[13px] text-muted">{t('intro', { mode: supported ? 'voice' : 'text' })}</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); parse(); }} className="flex flex-wrap items-end gap-2">
        <TextField
          id="voice-text" label={t('label')} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={t('placeholder')} maxLength={300} className="min-w-56 flex-1"
        />
        {supported && (
          <Button
            type="button" variant={listening ? 'accent' : 'secondary'} iconOnly onClick={listen} aria-pressed={listening}
            aria-label={listening ? t('stop') : t('dictate')} icon={listening ? <Square size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
          />
        )}
        <Button type="submit" disabled={state.loading || !text.trim()} loading={state.loading && !wine}>{state.loading && !wine ? t('parsing') : t('parse')}</Button>
      </form>

      {state.error && <p role="alert" className="text-sm text-urgent">{state.error}</p>}
      {state.saved && (
        <p role="status" className="text-[15px]">
          {t.rich('added', { name: state.saved.name, link: (chunks) => <Link href={`/wines/${state.saved?.id}`} className={cx('rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>{chunks}</Link> })}
        </p>
      )}

      {wine && (
        <div aria-live="polite" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <TextField label={t('name')} value={wine.name ?? ''} onChange={(e) => update('name', e.target.value)} className="sm:col-span-2 lg:col-span-3" />
          <TextField label={t('producer')} value={wine.producer ?? ''} onChange={(e) => update('producer', e.target.value)} />
          <TextField label={t('vintage')} type="number" value={wine.vintage ?? ''} onChange={(e) => update('vintage', e.target.value ? Number(e.target.value) : '')} />
          <TextField label={t('bottles')} type="number" min="1" value={wine.quantity ?? 1} onChange={(e) => update('quantity', Number(e.target.value))} />
          <Select label={t('type')} value={wine.type} onChange={(e) => update('type', e.target.value)} options={TYPES.map((value) => ({ value, label: tr(`wineType.${value}`) }))} />
          <TextField label={t('price')} type="number" min="0" step="0.01" value={wine.purchasePrice ?? ''} onChange={(e) => update('purchasePrice', e.target.value === '' ? '' : Number(e.target.value))} />
          <Select label={t('currency')} value={wine.currency ?? 'RON'} onChange={(e) => update('currency', e.target.value)} options={CURRENCY_OPTIONS.map((c) => ({ value: c, label: c }))} />
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
            <Button type="button" onClick={save} disabled={state.loading || !wine.name?.trim()} loading={state.loading}>{state.loading ? t('saving') : t('save')}</Button>
            <Button type="button" variant="ghost" onClick={() => setState((s) => ({ ...s, wine: null }))}>{t('discard')}</Button>
            <span className="text-xs text-muted">{state.source === 'ai' ? t('byAi') : t('noAi')}</span>
          </div>
        </div>
      )}
    </Card>
  );
}
