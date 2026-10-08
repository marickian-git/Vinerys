'use client';

import { useEffect } from 'react';
import { useSession } from '@/utils/auth-client';
import { applyThemeLocally, isTheme, readThemeCookie } from '@/utils/themes';

// Pe un dispozitiv nou (fără cookie) preia tema salvată pe cont.
// Dacă dispozitivul are deja o temă, aceea câștigă (sesiunea poate fi din cache, cu o valoare veche).
export default function ThemeSync() {
  const { data } = useSession();
  const theme = data?.user?.theme;

  useEffect(() => {
    if (isTheme(theme) && !readThemeCookie()) applyThemeLocally(theme);
  }, [theme]);

  return null;
}
