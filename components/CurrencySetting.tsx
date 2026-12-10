'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import Select from '@/components/ui/Select';
import { updateCurrency } from '@/utils/actions';
import { CURRENCIES } from '@/utils/currency';

// DATA-007: moneda în care se afișează statisticile; prețurile vinurilor rămân în moneda lor
export default function CurrencySetting({ initial = 'EUR' }) {
  const t = useTranslations('settings.currency');
  const [currency, setCurrency] = useState(initial);

  const change = async (event: React.ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value;
    setCurrency(next);
    const result = await updateCurrency(next);
    if (result?.error) toast.error(result.error);
    else toast.success(t('saved', { currency: next }));
  };

  return (
    <div className="flex flex-col gap-2 font-body">
      <Select
        id="currency-setting" label={t('label')} value={currency} onChange={change} className="max-w-56"
        options={CURRENCIES.map((code) => ({ value: code, label: code }))}
      />
      <p className="text-[13px] text-muted">{t('hint')}</p>
    </div>
  );
}
