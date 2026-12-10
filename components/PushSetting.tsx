'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import { appPath } from '@/utils/appPath';

// CELLAR-007: abonare la notificări push (rezumat lunar: ce intră / iese din fereastra de consum)
function keyToBytes(base64: string) {
  const padded = `${base64}${'='.repeat((4 - (base64.length % 4)) % 4)}`.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

export default function PushSetting() {
  const t = useTranslations('settings.push');
  const [state, setState] = useState<{ status: string; publicKey?: string }>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setState({ status: 'unsupported' });
      const config = await fetch(appPath('/api/push/subscribe')).then((r) => r.json()).catch(() => ({}));
      if (!config.enabled) return setState({ status: 'disabled' });
      const registration = await navigator.serviceWorker.getRegistration(appPath('/'));
      const subscription = registration?.active?.scriptURL.endsWith('/sw.js') ? await registration.pushManager.getSubscription() : null;
      if (!cancelled) setState({ status: subscription ? 'on' : 'off', publicKey: config.publicKey });
    })();
    return () => { cancelled = true; };
  }, []);

  const enable = async () => {
    try {
      if ((await Notification.requestPermission()) !== 'granted') return toast.error(t('permission'));
      const registration = await navigator.serviceWorker.register(appPath('/sw.js'), { scope: appPath('/') });
      await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(state.publicKey ?? '') });
      const response = await fetch(appPath('/api/push/subscribe'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(subscription) });
      if (!response.ok) throw new Error((await response.json()).error);
      setState((s) => ({ ...s, status: 'on' }));
      toast.success(t('enabled'));
    } catch (error: any) {
      toast.error(error.message || t('enableError'));
    }
  };

  const disable = async () => {
    const registration = await navigator.serviceWorker.getRegistration(appPath('/'));
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription) {
      await fetch(appPath('/api/push/subscribe'), { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: subscription.endpoint }) });
      await subscription.unsubscribe();
    }
    setState((s) => ({ ...s, status: 'off' }));
  };

  const text = t(state.status);

  return (
    <div className="flex flex-wrap items-center gap-3 font-body">
      <p className="min-w-0 flex-1 basis-60 text-[15px]">{text}</p>
      {state.status === 'off' && <Button size="sm" variant="secondary" onClick={enable}>{t('enable')}</Button>}
      {state.status === 'on' && <Button size="sm" variant="ghost" onClick={disable}>{t('disable')}</Button>}
    </div>
  );
}
