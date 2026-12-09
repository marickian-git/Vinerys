'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download } from 'lucide-react';
import Button from '@/components/ui/Button';

// PWA (6.1): instalarea aplicației pe telefon / desktop. Chrome și Edge au un buton; pe iPhone se face din Safari
export default function InstallApp() {
  const t = useTranslations('install');
  const [state, setState] = useState('manual'); // installed | ready | ios | manual

  useEffect(() => {
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const ios = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    const update = () => setState(standalone ? 'installed' : window.__vinerysInstall ? 'ready' : ios ? 'ios' : 'manual');
    update();
    window.addEventListener('vinerys-install-ready', update);
    window.addEventListener('appinstalled', () => setState('installed'));
    return () => window.removeEventListener('vinerys-install-ready', update);
  }, []);

  const install = async () => {
    const prompt = window.__vinerysInstall;
    if (!prompt) return;
    prompt.prompt();
    const { outcome } = await prompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
    window.__vinerysInstall = null;
    setState(outcome === 'accepted' ? 'installed' : 'manual');
  };

  return (
    <div className="flex flex-col gap-3 font-body">
      <p className="text-[15px]">{t(state)}</p>
      {state === 'ready' && <Button className="self-start" icon={<Download size={16} aria-hidden="true" />} onClick={install}>{t('button')}</Button>}
    </div>
  );
}
