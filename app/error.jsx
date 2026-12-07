'use client';

import { useEffect } from 'react';
import Button from '@/components/ui/Button';
import StatusScreen from '@/components/ui/StatusScreen';
import { appPath } from '@/utils/appPath';

export default function Error({ error, reset }) {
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
      eyebrow="Eroare neașteptată"
      title="Ceva s-a stricat"
      actions={(
        <>
          <Button onClick={reset}>Încearcă din nou</Button>
          <Button variant="secondary" href="/dashboard">Acasă</Button>
        </>
      )}
    >
      <p>A apărut o problemă tehnică. Poți încerca din nou sau te poți întoarce acasă.</p>
      {error?.message && (
        <code className="rounded-control border border-border bg-inset px-3 py-2 text-left text-xs break-all text-fg">{error.message}</code>
      )}
    </StatusScreen>
  );
}
