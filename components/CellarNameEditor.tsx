'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import { updateCellarName } from '@/utils/actions';

// Numele pivniței (apare pe Acasă și în Statistici); se editează din Setări
export default function CellarNameEditor({ initialName }: { initialName: string | null }) {
  const router = useRouter();
  const t = useTranslations('settings.cellarName');
  const [value, setValue] = useState(initialName ?? '');
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const result = await updateCellarName(value);
    setSaving(false);
    if (result?.error) return toast.error(result.error);
    toast.success(t('saved'));
    router.refresh();
  };

  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-3">
      <TextField
        label={t('label')} value={value} onChange={(e) => setValue(e.target.value)} maxLength={50}
        placeholder={t('placeholder')} className="min-w-56 flex-1" hint={t('hint')}
      />
      <Button type="submit" variant="secondary" loading={saving} disabled={!value.trim() || value.trim() === (initialName ?? '')}>{t('save')}</Button>
    </form>
  );
}
