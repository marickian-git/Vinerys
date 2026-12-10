'use client';

import { useEffect } from 'react';
import { useSession } from '@/utils/auth-client';
import { applyThemeLocally, isTheme, readThemeCookie } from '@/utils/themes';

// Pe un dispozitiv nou (fără cookie) preia tema salvată pe cont.
// Dacă dispozitivul are deja o temă, aceea câștigă (sesiunea poate fi din cache, cu o valoare veche).
export default function ThemeSync() {
  const { data } = useSession();
  // theme e un câmp adițional better-auth (utils/auth.ts), netipat în clientul de sesiune
  const theme = (data?.user as { theme?: string } | undefined)?.theme;

  useEffect(() => {
    if (isTheme(theme) && !readThemeCookie()) applyThemeLocally(theme);
  }, [theme]);

  return null;
}
