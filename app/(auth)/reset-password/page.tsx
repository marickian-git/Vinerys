'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import AuthCard, { authLink } from '@/components/auth/AuthCard';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import { authClient } from '@/utils/auth-client';

function ResetPasswordForm() {
  const router = useRouter();
  const t = useTranslations('auth.reset');
  const params = useSearchParams();
  const token = params.get('token');
  const linkError = params.get('error');
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!token || linkError) {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="text-[15px] font-semibold text-urgent">{t('invalid')}</p>
        <Link href="/forgot-password" className={authLink}>{t('requestNew')}</Link>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError(t('tooShort'));
    if (form.password !== form.confirm) return setError(t('mismatch'));

    setSaving(true);
    const { error: err } = await authClient.resetPassword({ newPassword: form.password, token });
    setSaving(false);
    if (err) {
      setError(err.code === 'INVALID_TOKEN' ? t('expired') : t('error'));
      return;
    }
    toast.success(t('done'));
    router.replace('/sign-in');
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {error && <p role="alert" className="text-sm font-semibold text-urgent">{error}</p>}
      <TextField
        label={t('newPassword')} type="password" placeholder={t('placeholder')} required minLength={8} autoComplete="new-password"
        value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
      />
      <TextField
        label={t('confirmLabel')} type="password" required minLength={8} autoComplete="new-password"
        value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })}
      />
      <Button type="submit" size="lg" loading={saving}>{saving ? t('saving') : t('submit')}</Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  const t = useTranslations('auth.reset');
  return (
    <AuthCard title={t('title')} subtitle={t('subtitle')}>
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthCard>
  );
}
