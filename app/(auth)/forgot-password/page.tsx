'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import AuthCard from '@/components/auth/AuthCard';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import { authClient } from '@/utils/auth-client';
import { appPath } from '@/utils/appPath';

export default function ForgotPasswordPage() {
  const t = useTranslations('auth');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    const { error: err } = await authClient.requestPasswordReset({ email, redirectTo: appPath('/reset-password') });
    if (err) {
      setError(err.status === 429 ? t('forgot.tooMany') : t('forgot.error'));
      setStatus('error');
      return;
    }
    // Același mesaj indiferent dacă adresa există (nu dezvăluim conturile)
    setStatus('sent');
  };

  return (
    <AuthCard title={t('forgot.title')} subtitle={t('forgot.subtitle')}>
      {status === 'sent' ? (
        <p role="status" className="text-[15px]">
          {t.rich('forgot.sent', { email, strong: (chunks) => <strong className="font-semibold">{chunks}</strong> })}
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          {status === 'error' && <p role="alert" className="text-sm font-semibold text-urgent">{error}</p>}
          <TextField
            label={t('email')} type="email" placeholder={t('emailPlaceholder')} required autoComplete="email"
            value={email} onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" size="lg" loading={status === 'sending'}>{status === 'sending' ? t('forgot.sending') : t('forgot.submit')}</Button>
        </form>
      )}
    </AuthCard>
  );
}
