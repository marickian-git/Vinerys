'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/utils/auth-client';
import { isLocale, readLocaleCookie, writeLocaleCookie } from '@/utils/locale';

// Pe un dispozitiv nou (fără cookie) preia limba salvată pe cont și re-randează pagina în ea.
// Dacă dispozitivul are deja o limbă, aceea câștigă (ca la temă, ThemeSync).
export default function LocaleSync() {
  const router = useRouter();
  const { data } = useSession();
  const locale = data?.user?.locale;

  useEffect(() => {
    if (!isLocale(locale) || readLocaleCookie()) return;
    writeLocaleCookie(locale);
    if (document.documentElement.lang !== locale) router.refresh();
  }, [locale, router]);

  return null;
}
