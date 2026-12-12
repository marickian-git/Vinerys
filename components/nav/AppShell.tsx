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
          'min-h-app',
          withNav && SIDEBAR_WIDTH,
          // Loc pentru meniul plutitor (68 px + 24 px spațiu + distanța lui față de marginea de jos)
          withMobileNav && 'pb-[calc(92px+var(--nav-bottom))] lg:pb-0',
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
