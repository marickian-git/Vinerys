'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { BarChart3, Grid3x3, House, Plus, Settings, UserRound, Wine, type LucideIcon } from 'lucide-react';
import Button from '@/components/ui/Button';
import { cx, focusRing } from '@/components/ui/cx';
import { useSession } from '@/utils/auth-client';
import { getDisplayImageUrl } from '@/utils/mediaUrl';
import { hidesMobileNav, isNavActive, NAV_ITEMS, type NavItem } from '@/utils/navigation';

type NavUser = { name?: string | null; image?: string | null; email?: string | null } | null | undefined;
import AddWineSheet from './AddWineSheet';
import { useCellar } from './CellarContext';
import { useLabelScan } from './useLabelScan';

const ICONS: Record<string, LucideIcon> = { home: House, cellar: Grid3x3, sommelier: Wine, profile: UserRound, stats: BarChart3 };
const byId = Object.fromEntries(NAV_ITEMS.map((entry) => [entry.id, entry]));

// Bara laterală e o placă proprie (închisă în Bento): tot ce e în ea preia culorile side-*
const SIDE_SCOPE = {
  '--fg': 'var(--side-fg)',
  '--muted': 'var(--side-muted)',
  '--chip': 'color-mix(in srgb, var(--side-fg) 10%, transparent)',
  '--hairline': 'color-mix(in srgb, var(--side-fg) 12%, transparent)',
  '--primary': 'var(--side-primary)',
  '--on-primary': 'var(--side-on-primary)',
  '--primary-glow': 'none',
  background: 'var(--side-bg)',
  borderColor: 'var(--side-border)',
  color: 'var(--side-fg)',
  boxShadow: 'var(--shadow-panel)',
  backdropFilter: 'var(--blur)',
  WebkitBackdropFilter: 'var(--blur)',
};

export const SIDEBAR_WIDTH = 'lg:pl-[264px]';

function Spinner() {
  return <span aria-hidden="true" className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent" />;
}

function Avatar({ user, className }: { user: NavUser; className?: string }) {
  const src = getDisplayImageUrl(user?.image, { width: 96 });
  return (
    <span aria-hidden="true" className={cx('flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-chip text-[13px] font-bold', className)}>
      {src ? <img src={src} alt="" className="size-full object-cover" /> : (user?.name?.charAt(0).toUpperCase() ?? '')}
    </span>
  );
}

// Telefon și tabletă: meniu plutitor jos, cu butonul de adăugare în mijloc (structura D)
function MobileNav({ pathname, scanning, onAdd }: { pathname: string; scanning: boolean; onAdd: (() => void) | null }) {
  const t = useTranslations();
  const item = (entry: NavItem) => {
    const Icon = ICONS[entry.id];
    const active = isNavActive(pathname, entry, { mobile: true });
    return (
      <Link
        key={entry.id}
        href={entry.href}
        aria-current={active ? 'page' : undefined}
        className={cx(
          'flex h-[52px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-pill px-2 text-[10.5px] transition',
          // Meniul plutitor stă pe fundalul paginii, deci folosește chip + accent (nav-active-* e pentru bara laterală)
          active ? 'bg-chip font-semibold text-accent' : 'font-medium text-muted hover:text-fg',
          focusRing,
        )}
      >
        <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
        {t(`nav.${entry.id}`)}
      </Link>
    );
  };

  return (
    <nav
      aria-label={t('nav.label')}
      className="fixed inset-x-4 z-40 mx-auto flex h-[68px] max-w-[440px] items-center justify-around rounded-pill border border-border px-1.5 font-body lg:hidden"
      style={{
        bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
        // Fundalul temei aproape opac: textul rămâne lizibil și în temele fără blur
        background: 'linear-gradient(var(--surface), var(--surface)), color-mix(in srgb, var(--bg) 82%, transparent)',
        backdropFilter: 'var(--blur)',
        WebkitBackdropFilter: 'var(--blur)',
        boxShadow: 'var(--shadow-panel), 0 18px 40px rgba(0,0,0,0.35)',
      }}
    >
      {item(byId.home)}
      {item(byId.cellar)}
      {onAdd && <button
        type="button"
        onClick={onAdd}
        disabled={scanning}
        aria-label={scanning ? t('common.scanning') : t('common.addBottle')}
        aria-haspopup="dialog"
        aria-busy={scanning || undefined}
        className={cx('flex size-[52px] shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition active:scale-95', focusRing)}
        style={{ boxShadow: '0 0 0 4px color-mix(in srgb, var(--primary) 25%, transparent), var(--primary-glow)' }}
      >
        {scanning ? <Spinner /> : <Plus size={24} strokeWidth={2} aria-hidden="true" />}
      </button>}
      {item(byId.sommelier)}
      {item(byId.profile)}
    </nav>
  );
}

function SideLink({ href, active, icon: Icon, children }: { href: string; active: boolean; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cx('flex h-11 items-center gap-3 rounded-control px-3 text-sm transition', active ? 'font-bold' : 'font-medium hover:bg-chip', focusRing)}
      style={active ? { background: 'var(--nav-active-bg)', color: 'var(--nav-active-fg)' } : { color: 'var(--muted)' }}
    >
      <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
      {children}
    </Link>
  );
}

// Desktop: bară laterală din sticlă, fixă (machetele „Desktop” de pe canvas)
function Sidebar({ pathname, scanning, onAdd, user }: { pathname: string; scanning: boolean; onAdd: (() => void) | null; user: NavUser }) {
  const t = useTranslations();
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] bg-bg p-4 font-body lg:block">
      <div
        className="flex h-full flex-col gap-1.5 rounded-card border px-3.5 py-5"
        style={SIDE_SCOPE}
      >
        <Link href="/dashboard" className={cx('mb-3 flex items-center gap-2.5 rounded-control px-2 py-1', focusRing)}>
          <span aria-hidden="true" className="flex size-[34px] items-center justify-center rounded-[11px] bg-primary text-on-primary">
            <Wine size={18} strokeWidth={1.8} />
          </span>
          <span className="font-display text-[26px] leading-none [font-weight:var(--display-weight)]">Vinerys</span>
        </Link>

        {onAdd && (
          <Button size="sm" onClick={onAdd} loading={scanning} icon={<Plus size={18} strokeWidth={2} />} aria-haspopup="dialog" className="mb-3.5 w-full">
            {scanning ? t('common.scanningProgress') : t('common.addBottle')}
          </Button>
        )}

        <nav aria-label={t('nav.label')} className="flex flex-col gap-0.5">
          {['home', 'cellar', 'sommelier', 'stats'].map((id) => byId[id]).map((entry) => (
            <SideLink key={entry.id} href={entry.href} active={isNavActive(pathname, entry)} icon={ICONS[entry.id]}>
              {t(`nav.${entry.id}`)}
            </SideLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-1.5">
          <SideLink href="/settings" active={pathname.startsWith('/settings')} icon={Settings}>{t('nav.settings')}</SideLink>
          <Link
            href="/profile"
            aria-current={pathname.startsWith('/profile') ? 'page' : undefined}
            className={cx('flex items-center gap-2.5 rounded-control border-t border-hairline px-2 pt-3 pb-1', focusRing)}
          >
            <Avatar user={user} className="size-9" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-semibold">{user?.name ?? t('nav.profile')}</span>
              <span className="truncate text-xs text-muted">{user?.email ?? ''}</span>
            </span>
          </Link>
        </div>
      </div>
    </aside>
  );
}

export default function AppNav() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [sheetOpen, setSheetOpen] = useState(false);
  const { scanning, inputs, openCamera, openGallery } = useLabelScan();
  // Cine are doar vizualizare într-o pivniță comună nu primește „Adaugă o sticlă” (D15)
  const { canEdit } = useCellar();
  const onAdd = canEdit ? () => setSheetOpen(true) : null;

  return (
    <>
      {inputs}
      <Sidebar pathname={pathname} scanning={scanning} onAdd={onAdd} user={session?.user} />
      {!hidesMobileNav(pathname) && <MobileNav pathname={pathname} scanning={scanning} onAdd={onAdd} />}
      <AddWineSheet open={sheetOpen} onClose={() => setSheetOpen(false)} onCamera={openCamera} onGallery={openGallery} />
    </>
  );
}
