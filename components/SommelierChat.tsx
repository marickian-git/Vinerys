'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, Sparkles, SquarePen } from 'lucide-react';
import Button from '@/components/ui/Button';
import { cx, focusRing } from '@/components/ui/cx';
import { askSommelier } from '@/utils/actions';
import { wineColor } from '@/utils/wineColor';

const STARTERS = ['lamb', 'soon', 'fish', 'taste'];

// Vinul recomandat, cum îl întoarce tool-ul (server/sommelierTools compact)
type ChatWine = { id: string; name: string; producer?: string; vintage?: number; location?: string; [field: string]: any };
interface ChatMessage { role: string; content: string; error?: boolean; wines?: ChatWine[]; tools?: string[] }

function WinePick({ wine }: { wine: ChatWine }) {
  const meta = [wine.producer, wine.vintage, wine.location].filter(Boolean).join(' · ');
  return (
    <Link
      href={`/wines/${wine.id}`}
      className={cx('flex min-h-14 flex-1 basis-56 gap-3 rounded-control border border-border bg-inset p-3 hover:bg-chip', focusRing)}
    >
      <span aria-hidden="true" className="w-2 shrink-0 rounded-full" style={{ background: wineColor(wine).hex }} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-display text-lg leading-tight [font-weight:var(--display-weight)]">{wine.name}</span>
        {meta && <span className="truncate text-xs text-muted">{meta}</span>}
      </span>
    </Link>
  );
}

function Message({ message }: { message: ChatMessage }) {
  const t = useTranslations('sommelier');
  if (message.role === 'user') {
    return (
      <div className="max-w-[85%] self-end whitespace-pre-line rounded-[22px] rounded-br-md bg-primary px-4 py-3 text-[15px] text-on-primary">
        {message.content}
      </div>
    );
  }
  return (
    <div className="flex w-full max-w-[640px] flex-col gap-3 self-start rounded-[26px] rounded-tl-md border border-border bg-surface p-4 [backdrop-filter:var(--blur)]">
      {!message.error && (
        <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.08em] text-accent uppercase">
          <Sparkles size={13} aria-hidden="true" /> {t('aiSuggestion')}
        </span>
      )}
      <p className={cx('whitespace-pre-line text-[15px] leading-relaxed', message.error && 'text-muted')}>{message.content}</p>
      {(message.wines?.length ?? 0) > 0 && (
        <ul className="flex flex-wrap gap-2">
          {message.wines?.map((wine) => <li key={wine.id} className="flex flex-1 basis-56"><WinePick wine={wine} /></li>)}
        </ul>
      )}
      {(message.tools?.length ?? 0) > 0 && (
        <span className="text-xs text-muted">{t('searched', { count: message.tools?.length ?? 0 })}</span>
      )}
    </div>
  );
}

// AI-001: chat cu Sommelierul, care caută în pivnița reală înainte să recomande (macheta W-Sommelier)
export default function SommelierChat() {
  const t = useTranslations('sommelier');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || busy) return;
    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setInput('');
    setBusy(true);
    const history = next.map(({ role, content: c }) => ({ role, content: c })).slice(-20);
    const reply: { error?: string; [field: string]: any } = await askSommelier(history).catch(() => ({ error: t('networkError') }));
    setBusy(false);
    setMessages((current) => [...current, reply.error
      ? { role: 'assistant', content: reply.error, error: true }
      : { role: 'assistant', content: reply.answer, wines: reply.wines, tools: reply.tools }]);
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      {messages.length > 0 && (
        <Button variant="secondary" size="sm" className="self-end" icon={<SquarePen size={16} aria-hidden="true" />} onClick={() => setMessages([])} disabled={busy}>
          {t('newConversation')}
        </Button>
      )}
      <div role="log" aria-live="polite" aria-label={t('log')} className="flex min-h-32 flex-1 flex-col gap-3">
        {messages.length === 0 && (
          <p className="text-[15px] text-muted">{t('intro')}</p>
        )}
        {messages.map((message, index) => <Message key={index} message={message} />)}
        {busy && (
          <div className="self-start rounded-[26px] rounded-tl-md border border-border bg-surface px-4 py-3 text-[15px] text-muted">
            {t('thinking')}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Jos în card; pe telefon rămâne deasupra meniului plutitor când derulezi */}
      <div className="sticky bottom-[calc(96px+env(safe-area-inset-bottom,0px))] flex flex-col gap-2.5 lg:bottom-6">
        {messages.length === 0 && (
          <div className="flex flex-wrap gap-1.5">
            {STARTERS.map((id) => t(`starters.${id}`)).map((starter) => (
              <button
                key={starter} type="button" onClick={() => send(starter)}
                className={cx(
                  'min-h-11 rounded-pill border px-3.5 text-left text-[13px] font-semibold text-fg sm:min-h-9',
                  'border-[color-mix(in_srgb,var(--accent)_40%,transparent)] bg-[color-mix(in_srgb,var(--accent)_10%,var(--bg))] hover:bg-chip',
                  focusRing,
                )}
              >
                {starter}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => { e.preventDefault(); send(); }}
          className="flex items-center gap-1.5 rounded-pill border border-[var(--field-border)] bg-[color-mix(in_srgb,var(--surface)_60%,var(--bg))] py-1.5 pr-1.5 pl-5 shadow-[var(--shadow-card)] [backdrop-filter:var(--blur)]"
        >
          <label htmlFor="sommelier-input" className="sr-only">{t('question')}</label>
          <input
            id="sommelier-input" value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000}
            placeholder={t('placeholder')}
            className="min-h-11 min-w-0 flex-1 bg-transparent text-[15px] text-fg placeholder:text-muted focus:outline-none"
          />
          <Button type="submit" size="sm" iconOnly aria-label={t('send')} icon={<ArrowRight size={18} aria-hidden="true" />} disabled={busy || !input.trim()} />
        </form>
      </div>
    </div>
  );
}
