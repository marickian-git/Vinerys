'use client';

import { useState, useSyncExternalStore } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';

const KEY = 'vinerys:followups-dismissed';

// localStorage citit fără efect (fără flash și fără hydration mismatch): pe server nu afișăm nimic
const subscribe = (callback) => {
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
};
const readStored = () => {
  try {
    return localStorage.getItem(KEY) || '[]';
  } catch {
    return '[]';
  }
};

// HOME-005: „Cum a fost?” pentru sticlele deschise ieri sau în ultimele zile, fără degustare notată
export default function FollowUpBanner({ items = [] }) {
  const t = useTranslations('cellar');
  const locale = useLocale();
  const stored = useSyncExternalStore(subscribe, readStored, () => null);
  const [local, setLocal] = useState([]);
  if (stored === null) return null;
  let saved = [];
  try { saved = JSON.parse(stored); } catch { /* valoare coruptă: o ignorăm */ }
  const dismissed = [...saved, ...local];
  const keyOf = (item) => `${item.wineId}:${new Date(item.at).toISOString()}`;
  const visible = items.filter((item) => !dismissed.includes(keyOf(item))).slice(0, 3);
  if (!visible.length) return null;

  const dismiss = (item) => {
    setLocal((current) => [...current, keyOf(item)]);
    try { localStorage.setItem(KEY, JSON.stringify([...saved, keyOf(item)].slice(-50))); } catch { /* fără stocare: dispare doar până la reload */ }
  };

  return (
    <Card as="section" aria-label={t('followUp')} className="flex flex-col gap-2" style={{ borderColor: 'var(--accent)' }}>
      {visible.map((item) => (
        <div key={keyOf(item)} className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-[14px]">
            {t.rich('followUpText', {
              wine: item.wineName,
              day: new Date(item.at).toLocaleDateString(locale, { weekday: 'long' }),
              strong: (chunks) => <strong className="font-semibold">{chunks}</strong>,
            })}
          </p>
          <Button size="sm" href={`/wines/${item.wineId}#jurnal`}>{t('note')}</Button>
          <Button size="sm" variant="ghost" onClick={() => dismiss(item)}>{t('notNow')}</Button>
        </div>
      ))}
    </Card>
  );
}
