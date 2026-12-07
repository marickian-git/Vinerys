'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { authClient } from '@/utils/auth-client';
import { appPath } from '@/utils/appPath';

export default function EmailVerificationBanner({ email }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const resend = async () => {
    setSending(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: appPath('/dashboard?verified=1') });
    setSending(false);
    if (error) {
      toast.error(error.status === 429 ? 'Prea multe cereri. Încearcă mai târziu.' : 'Nu am putut trimite emailul');
      return;
    }
    setSent(true);
    toast.success('Email de confirmare trimis');
  };

  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 text-sm" style={{ borderColor: 'var(--accent)' }}>
      <span className="min-w-0 flex-1 basis-64">
        Adresa <strong className="font-semibold">{email}</strong> nu este confirmată. Confirmarea îți permite să-ți recuperezi contul.
      </span>
      <Button size="sm" variant="secondary" onClick={resend} loading={sending} disabled={sent}>
        {sent ? 'Trimis' : sending ? 'Se trimite…' : 'Trimite emailul de confirmare'}
      </Button>
    </Card>
  );
}
