'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { getWinePairing } from '@/utils/actions';

// HOME-003: „Ce gătesc cu el?” — 3 preparate, temperatură și decantare, din cache sau generate la cerere
export default function WinePairing({ wineId, initialPairing = null }) {
  const [pairing, setPairing] = useState(initialPairing);
  const [loading, setLoading] = useState(false);

  const load = async (refresh = false) => {
    setLoading(true);
    try {
      const result = await getWinePairing(wineId, { refresh });
      if (result?.error) throw new Error(result.error);
      setPairing(result.pairing);
    } catch (error) {
      toast.error(error.message || 'Nu am putut genera sugestiile');
    } finally {
      setLoading(false);
    }
  };

  if (!pairing) {
    return (
      <Button variant="secondary" size="sm" className="self-start" onClick={() => load(false)} loading={loading}>
        {loading ? 'Sommelierul se gândește…' : 'Ce gătesc cu el?'}
      </Button>
    );
  }

  const facts = [
    pairing.servingTemperature && `Servire: ${pairing.servingTemperature.min}–${pairing.servingTemperature.max} °C`,
    pairing.decantMinutes > 0 ? `Decantare: ${pairing.decantMinutes} min` : 'Fără decantare',
    pairing.glass && `Pahar: ${pairing.glass}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-3 font-body">
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        {pairing.dishes.map((dish) => (
          <li key={dish.name}>
            <span className="font-semibold">{dish.name}</span>
            {dish.why && <span className="block text-[13px] text-muted">{dish.why}</span>}
          </li>
        ))}
      </ol>
      <p className="text-[13px] text-muted">{facts.join(' · ')}</p>
      {pairing.tip && <p className="text-[13px] italic text-muted">{pairing.tip}</p>}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => load(true)} loading={loading}>
          {loading ? 'Se regenerează…' : 'Alte sugestii'}
        </Button>
        <span className="text-xs text-muted">Generat de AI</span>
      </div>
    </div>
  );
}
