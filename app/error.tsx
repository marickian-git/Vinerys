'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import StatusScreen from '@/components/ui/StatusScreen';
import { appPath } from '@/utils/appPath';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('status');
  useEffect(() => {
    console.error(error);
    // REFACTOR-006: eroarea ajunge în logurile serverului (și în Sentry/GlitchTip, dacă e configurat)
    fetch(appPath('/api/client-errors'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: error?.name, message: error?.message ?? String(error), stack: error?.stack, digest: error?.digest, path: window.location.pathname }),
    }).catch(() => {});
  }, [error]);

  return (
    <StatusScreen
      tone="urgent"
      eyebrow={t('errorEyebrow')}
      title={t('errorTitle')}
      actions={(
        <>
          <Button onClick={reset}>{t('retry')}</Button>
          <Button variant="secondary" href="/dashboard">{t('home')}</Button>
        </>
      )}
    >
      <p>{t('errorText')}</p>
      {error?.message && (
        <code className="rounded-control border border-border bg-inset px-3 py-2 text-left text-xs break-all text-fg">{error.message}</code>
      )}
    </StatusScreen>
  );
}
