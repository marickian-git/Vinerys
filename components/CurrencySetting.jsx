'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import Select from '@/components/ui/Select';
import { updateCurrency } from '@/utils/actions';
import { CURRENCIES } from '@/utils/currency';

// DATA-007: moneda în care se afișează statisticile; prețurile vinurilor rămân în moneda lor
export default function CurrencySetting({ initial = 'EUR' }) {
  const [currency, setCurrency] = useState(initial);

  const change = async (event) => {
    const next = event.target.value;
    setCurrency(next);
    const result = await updateCurrency(next);
    if (result?.error) toast.error(result.error);
    else toast.success(`Statisticile se afișează în ${next}`);
  };

  return (
    <div className="flex flex-col gap-2 font-body">
      <Select
        id="currency-setting" label="Moneda statisticilor" value={currency} onChange={change} className="max-w-56"
        options={CURRENCIES.map((code) => ({ value: code, label: code }))}
      />
      <p className="text-[13px] text-muted">Valorile în alte monede se convertesc cu cursul zilnic BCE. Prețul fiecărui vin rămâne în moneda în care l-ai introdus.</p>
    </div>
  );
}
