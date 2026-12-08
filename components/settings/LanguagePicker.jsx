'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import toast from 'react-hot-toast';
import Select from '@/components/ui/Select';
import { updateLocale } from '@/utils/actions';
import { LOCALES } from '@/utils/locale';

// Setări → Limbă (I18N): se salvează pe cont și în cookie, apoi pagina se re-randează în limba nouă
export default function LanguagePicker() {
  const t = useTranslations('settings.language');
  const router = useRouter();
  const current = useLocale();
  const [value, setValue] = useState(current);
  const [pending, startTransition] = useTransition();
  // Confirmarea apare după re-randare, deja în limba nouă
  const [saved, setSaved] = useState(null);
  useEffect(() => {
    if (saved && saved === current) {
      toast.success(t('saved'));
      setSaved(null); // eslint-disable-line react-hooks/set-state-in-effect -- o singură confirmare pe schimbare
    }
  }, [saved, current, t]);

  const change = (event) => {
    const next = event.target.value;
    setValue(next);
    startTransition(async () => {
      const result = await updateLocale(next);
      if (result?.error) {
        setValue(current);
        return toast.error(result.error);
      }
      setSaved(next);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-2 font-body">
      <Select
        id="language-setting" label={t('label')} value={value} onChange={change} disabled={pending} className="max-w-56"
        options={LOCALES.map((locale) => ({ value: locale.id, label: locale.name }))}
      />
      <p className="text-[13px] text-muted">{t('hint')}</p>
    </div>
  );
}
