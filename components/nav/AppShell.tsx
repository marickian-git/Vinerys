'use client';

import { usePathname } from 'next/navigation';
import { cx } from '@/components/ui/cx';
import { hidesMobileNav, isRestyled, showsAppNav } from '@/utils/navigation';
import AppNav, { SIDEBAR_WIDTH } from './AppNav';
import { CellarBanner, CellarProvider, type CellarView } from './CellarContext';
import OfflineStatus from './OfflineStatus';

// Navigația apare doar pe rutele aplicației (toate protejate), deci nu așteaptă sesiunea și nu mută conținutul
export default function AppShell({ cellar, children }: { cellar?: CellarView | null; children: React.ReactNode }) {
  const pathname = usePathname();
  const withNav = showsAppNav(pathname);
  const withMobileNav = withNav && !hidesMobileNav(pathname);

  return (
    <CellarProvider value={cellar}>
      {withNav && <AppNav />}
      <main
        id="continut"
        tabIndex={-1}
        className={cx(
          'min-h-screen',
          withNav && SIDEBAR_WIDTH,
          // Loc pentru meniul plutitor (68 px + 16 px distanță + zona de jos a telefonului)
          withMobileNav && 'pb-[calc(104px+env(safe-area-inset-bottom,0px))] lg:pb-0',
        )}
        style={{ background: isRestyled(pathname) ? 'var(--bg)' : '#0d0608' }}
      >
        {withNav && <OfflineStatus />}
        {withNav && <CellarBanner />}
        {children}
      </main>
    </CellarProvider>
  );
}
