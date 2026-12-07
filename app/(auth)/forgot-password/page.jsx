'use client';

import { useState } from 'react';
import AuthCard from '@/components/auth/AuthCard';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import { authClient } from '@/utils/auth-client';
import { appPath } from '@/utils/appPath';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setStatus('sending');
    const { error: err } = await authClient.requestPasswordReset({ email, redirectTo: appPath('/reset-password') });
    if (err) {
      setError(err.status === 429 ? 'Prea multe cereri. Încearcă din nou mai târziu.' : 'Nu am putut trimite cererea. Încearcă din nou.');
      setStatus('error');
      return;
    }
    // Același mesaj indiferent dacă adresa există (nu dezvăluim conturile)
    setStatus('sent');
  };

  return (
    <AuthCard title="Ai uitat parola?" subtitle="Îți trimitem pe email un link pentru a alege o parolă nouă.">
      {status === 'sent' ? (
        <p role="status" className="text-[15px]">
          Dacă există un cont pentru <strong className="font-semibold">{email}</strong>, vei primi în câteva minute un email cu linkul de resetare.
          Verifică și folderul Spam.
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          {status === 'error' && <p role="alert" className="text-sm font-semibold text-urgent">{error}</p>}
          <TextField
            label="Adresă email" type="email" placeholder="email@exemplu.ro" required autoComplete="email"
            value={email} onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" size="lg" loading={status === 'sending'}>{status === 'sending' ? 'Se trimite…' : 'Trimite linkul'}</Button>
        </form>
      )}
    </AuthCard>
  );
}
