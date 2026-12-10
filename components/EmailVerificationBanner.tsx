'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { authClient } from '@/utils/auth-client';
import { appPath } from '@/utils/appPath';

export default function EmailVerificationBanner({ email }: { email: string }) {
  const t = useTranslations('settings.verify');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const resend = async () => {
    setSending(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: appPath('/dashboard?verified=1') });
    setSending(false);
    if (error) {
      toast.error(error.status === 429 ? t('tooMany') : t('error'));
      return;
    }
    setSent(true);
    toast.success(t('sent'));
  };

  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 text-sm" style={{ borderColor: 'var(--accent)' }}>
      <span className="min-w-0 flex-1 basis-64">
        {t.rich('text', { email, strong: (chunks) => <strong className="font-semibold">{chunks}</strong> })}
      </span>
      <Button size="sm" variant="secondary" onClick={resend} loading={sending} disabled={sent}>
        {sent ? t('sentShort') : sending ? t('sending') : t('send')}
      </Button>
    </Card>
  );
}
