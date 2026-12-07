'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import AuthCard, { authLink } from '@/components/auth/AuthCard';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import { authClient } from '@/utils/auth-client';

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token');
  const linkError = params.get('error');
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!token || linkError) {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className="text-[15px] font-semibold text-urgent">Linkul de resetare este invalid sau a expirat.</p>
        <Link href="/forgot-password" className={authLink}>Cere un link nou</Link>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Parola trebuie să aibă minim 8 caractere.');
    if (form.password !== form.confirm) return setError('Parolele nu coincid.');

    setSaving(true);
    const { error: err } = await authClient.resetPassword({ newPassword: form.password, token });
    setSaving(false);
    if (err) {
      setError(err.code === 'INVALID_TOKEN' ? 'Linkul a expirat sau a fost deja folosit. Cere unul nou.' : 'Nu am putut schimba parola. Încearcă din nou.');
      return;
    }
    toast.success('Parola a fost schimbată. Te poți autentifica.');
    router.replace('/sign-in');
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {error && <p role="alert" className="text-sm font-semibold text-urgent">{error}</p>}
      <TextField
        label="Parolă nouă" type="password" placeholder="minim 8 caractere" required minLength={8} autoComplete="new-password"
        value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
      />
      <TextField
        label="Confirmă parola" type="password" required minLength={8} autoComplete="new-password"
        value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })}
      />
      <Button type="submit" size="lg" loading={saving}>{saving ? 'Se salvează…' : 'Salvează parola'}</Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthCard title="Parolă nouă" subtitle="Alege o parolă nouă pentru contul tău.">
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthCard>
  );
}
