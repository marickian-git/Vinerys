'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button';
import { consumeWine } from '@/utils/actions';

// CELLAR-002: după scanarea QR-ului, deschiderea sticlei e un singur tap (scanarea e deja confirmarea)
export default function QuickConsume({ wineId, quantity }) {
  const [remaining, setRemaining] = useState(quantity);
  const [state, setState] = useState('idle'); // idle | saving | done | error
  const [error, setError] = useState('');

  const consume = async () => {
    setState('saving');
    const result = await consumeWine(wineId, 1).catch(() => ({ error: 'Eroare de rețea' }));
    if (result?.success) {
      setRemaining(result.remaining);
      setState('done');
    } else {
      setError(result?.error || 'Nu am putut salva');
      setState('error');
    }
  };

  if (state === 'done') {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="font-display text-2xl [font-weight:var(--display-weight)]">
          Noroc! {remaining > 0 ? `Mai ai ${remaining} ${remaining === 1 ? 'sticlă' : 'sticle'}.` : 'A fost ultima sticlă.'}
        </p>
        <Button size="lg" href={`/wines/${wineId}#jurnal`}>Notează cum a fost</Button>
      </div>
    );
  }
  if (remaining <= 0) return <p className="text-[15px] text-muted">Nu mai ai sticle din acest vin în pivniță.</p>;
  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" onClick={consume} loading={state === 'saving'}>{state === 'saving' ? 'Se salvează…' : 'Deschid o sticlă'}</Button>
      <span className="text-[13px] text-muted">{remaining} {remaining === 1 ? 'sticlă' : 'sticle'} în pivniță</span>
      {state === 'error' && <p role="alert" className="text-sm font-semibold text-urgent">{error}</p>}
    </div>
  );
}
