'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CloudOff, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { QUEUE_EVENT, flushQueue, pendingActions } from '@/utils/offline';

// PWA offline (6.1): bara „Ești offline” + acțiunile în așteptare; la revenirea rețelei le trimite și reîmprospătează pagina
export default function OfflineStatus() {
  const t = useTranslations('offline');
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);

  const count = useCallback(() => pendingActions().then((list) => setPending(list.length)).catch(() => {}), []);
  const sync = useCallback(async () => {
    const { sent, failed, needsSignIn } = await flushQueue().catch(() => ({ sent: 0, failed: 0, needsSignIn: false }));
    if (sent) toast.success(t('synced', { count: sent }));
    if (failed) toast.error(t('syncFailed', { count: failed }));
    // Sesiunea a expirat cât a fost offline: acțiunile rămân în coadă până te conectezi din nou
    if (needsSignIn) toast.error(t('signInToSync'), { id: 'offline-sign-in' });
    if (sent || failed) router.refresh();
    count();
  }, [count, router, t]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    const back = () => { update(); sync(); };
    update();
    count();
    if (navigator.onLine) sync();
    window.addEventListener('online', back);
    window.addEventListener('offline', update);
    window.addEventListener(QUEUE_EVENT, count);
    return () => {
      window.removeEventListener('online', back);
      window.removeEventListener('offline', update);
      window.removeEventListener(QUEUE_EVENT, count);
    };
  }, [count, sync]);

  if (online && !pending) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-b border-border bg-chip px-4 py-2 text-center font-body text-[13px] text-fg">
      {online ? <RefreshCw size={15} aria-hidden="true" className="text-accent" /> : <CloudOff size={15} aria-hidden="true" className="text-accent" />}
      <span>{online ? t('syncing', { count: pending }) : t('offline')}</span>
      {!online && pending > 0 && <span className="font-semibold">{t('pending', { count: pending })}</span>}
    </div>
  );
}
