'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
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

  const field: CSSProperties = { minWidth: 0, background: 'var(--inset)', color: 'var(--fg)', border: '1px solid color-mix(in srgb, var(--accent) 35%, transparent)', borderRadius: 10, padding: '0.6rem 0.8rem', fontSize: '0.95rem', width: '100%', boxSizing: 'border-box' };
  const label: CSSProperties = { display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--muted)' };
  const button: CSSProperties = { padding: '0.7rem 1.1rem', borderRadius: 10, border: 'none', background: 'var(--primary)', color: 'var(--on-primary)', fontSize: '0.9rem', cursor: 'pointer' };
  const wine = state.wine;

  return (
    <section aria-labelledby="voice-add-title" className="rounded-card border border-border bg-surface p-4 font-body text-fg [backdrop-filter:var(--blur)] sm:p-5">
      <h2 id="voice-add-title" className="mb-1 font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{t('title')}</h2>
      <p style={{ margin: '0 0 0.9rem', fontSize: '0.82rem', color: 'var(--muted)' }}>
        {t('intro', { mode: supported ? 'voice' : 'text' })}
      </p>
      <form onSubmit={(e) => { e.preventDefault(); parse(); }} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {supported && (
          <button type="button" onClick={listen} aria-pressed={listening} aria-label={listening ? t('stop') : t('dictate')} style={{ ...button, background: listening ? 'var(--accent)' : 'var(--chip)', minWidth: 48 }}>
            {listening ? '■' : '🎤'}
          </button>
        )}
        <label htmlFor="voice-text" style={{ position: 'absolute', left: -9999 }}>{t('label')}</label>
        <input id="voice-text" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('placeholder')} maxLength={300} style={{ ...field, flex: '1 1 220px', width: 'auto' }} />
        <button type="submit" disabled={state.loading || !text.trim()} style={button}>{state.loading && !wine ? t('parsing') : t('parse')}</button>
      </form>

      {state.error && <p role="alert" style={{ color: 'var(--urgent)', margin: '0.8rem 0 0' }}>{state.error}</p>}
      {state.saved && (
        <p role="status" style={{ margin: '0.8rem 0 0' }}>
          {t.rich('added', { name: state.saved.name, link: (chunks) => <Link href={`/wines/${state.saved?.id}`} style={{ color: 'var(--accent)' }}>{chunks}</Link> })}
        </p>
      )}

      {wine && (
        <div aria-live="polite" style={{ marginTop: '1rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.7rem' }}>
          <label style={{ ...label, gridColumn: '1 / -1' }}>{t('name')}<input value={wine.name ?? ''} onChange={(e) => update('name', e.target.value)} style={field} /></label>
          <label style={label}>{t('producer')}<input value={wine.producer ?? ''} onChange={(e) => update('producer', e.target.value)} style={field} /></label>
          <label style={label}>{t('vintage')}<input type="number" value={wine.vintage ?? ''} onChange={(e) => update('vintage', e.target.value ? Number(e.target.value) : '')} style={field} /></label>
          <label style={label}>{t('bottles')}<input type="number" min="1" value={wine.quantity ?? 1} onChange={(e) => update('quantity', Number(e.target.value))} style={field} /></label>
          <label style={label}>{t('type')}
            <select value={wine.type} onChange={(e) => update('type', e.target.value)} style={field}>
              {TYPES.map((value) => <option key={value} value={value}>{tr(`wineType.${value}`)}</option>)}
            </select>
          </label>
          <label style={label}>{t('price')}<input type="number" min="0" step="0.01" value={wine.purchasePrice ?? ''} onChange={(e) => update('purchasePrice', e.target.value === '' ? '' : Number(e.target.value))} style={field} /></label>
          <label style={label}>{t('currency')}
            <select value={wine.currency ?? 'RON'} onChange={(e) => update('currency', e.target.value)} style={field}>
              {CURRENCY_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" onClick={save} disabled={state.loading || !wine.name?.trim()} style={button}>{state.loading ? t('saving') : t('save')}</button>
            <button type="button" onClick={() => setState((s) => ({ ...s, wine: null }))} style={{ ...button, background: 'transparent', border: '1px solid color-mix(in srgb, var(--accent) 35%, transparent)' }}>{t('discard')}</button>
            <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{state.source === 'ai' ? t('byAi') : t('noAi')}</span>
          </div>
        </div>
      )}
    </section>
  );
}
