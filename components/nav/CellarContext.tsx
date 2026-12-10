'use client';

import { createContext, useContext } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Users } from 'lucide-react';
import { cx, focusRing } from '@/components/ui/cx';
import { canEdit } from '@/utils/cellars';

// Pivnița activă (D15) pentru interfață: rolul ascunde butoanele de scriere pentru cine are doar vizualizare.
// Serverul verifică oricum rolul (cellarWriter); asta e doar ca să nu oferim acțiuni care ar fi refuzate.
export interface CellarView {
  role: string;
  shared: boolean;
  ownerName: string | null;
}

const CellarContext = createContext<CellarView>({ role: 'OWNER', shared: false, ownerName: null });

export function CellarProvider({ value, children }: { value?: CellarView | null; children: React.ReactNode }) {
  return <CellarContext.Provider value={value ?? { role: 'OWNER', shared: false, ownerName: null }}>{children}</CellarContext.Provider>;
}

export function useCellar() {
  const cellar = useContext(CellarContext);
  return { ...cellar, canEdit: canEdit(cellar.role) };
}

/** Bara „Lucrezi în pivnița X” când nu ești în pivnița ta */
export function CellarBanner() {
  const t = useTranslations('sharedCellar');
  const { shared, ownerName, role } = useCellar();
  if (!shared) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-border bg-chip px-4 py-2 text-center font-body text-[13px] text-fg">
      <Users size={15} aria-hidden="true" className="text-accent" />
      <span>{t(role === 'VIEWER' ? 'bannerViewer' : 'banner', { name: ownerName ?? '' })}</span>
      <Link href="/settings" className={cx('rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>{t('bannerSwitch')}</Link>
    </div>
  );
}
