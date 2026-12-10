'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { acceptCellarInvite } from '@/utils/actions';

export default function AcceptInviteButton({ token }: { token: string }) {
  const t = useTranslations('invite');
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const accept = async () => {
    setSaving(true);
    const result = await acceptCellarInvite(token);
    if (result?.error) {
      setSaving(false);
      return toast.error(result.error);
    }
    toast.success(t('accepted'));
    router.push('/dashboard');
  };

  return <Button size="lg" onClick={accept} loading={saving}>{saving ? t('accepting') : t('accept')}</Button>;
}
