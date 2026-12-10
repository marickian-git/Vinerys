import Link from 'next/link';
import { Wine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import { Bottle } from '@/components/home/WineVisual';
import { WINE_COLORS } from '@/utils/wineColor';

const FEATURES = ['tonight', 'scan', 'sommelier'];

export const authLink = cx('rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing);

// Cadrul paginilor de autentificare pe tokeni: pe desktop, panoul cu marca la stânga și formularul la dreapta;
// pe telefon, marca deasupra formularului. Tema e cea din cookie (implicit A), fiindcă nu există încă o sesiune.
export default function AuthCard({ title, subtitle, children, footer, tagline }: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  tagline?: string;
}) {
  const t = useTranslations('auth');
  return (
    <div className="relative grid min-h-screen overflow-hidden bg-bg font-body text-fg lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 -left-20 h-[520px] w-[640px] rounded-full opacity-[var(--aura-o)] blur-[110px]" style={{ background: 'var(--aura)' }} />

      <aside className="relative hidden flex-col justify-between p-12 lg:flex">
        <Brand />
        <div className="flex items-end gap-8">
          <div aria-hidden="true" className="flex items-end gap-3">
            <Bottle color={WINE_COLORS.garnet} id="auth-1" className="h-[150px] w-[50px] opacity-80" />
            <Bottle color={WINE_COLORS.ruby} id="auth-2" className="h-[210px] w-[70px]" />
            <Bottle color={WINE_COLORS.straw} id="auth-3" className="h-[170px] w-[56px] opacity-90" />
          </div>
          <div className="flex max-w-md flex-col gap-4 pb-4">
            <p className="font-display text-[44px] leading-[1.05] [font-weight:var(--display-weight)]">{tagline ?? t('tagline')}</p>
            <ul className="flex flex-col gap-2 text-[15px] text-muted">
              {FEATURES.map((feature) => (
                <li key={feature} className="flex items-center gap-2"><span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />{t(`features.${feature}`)}</li>
              ))}
            </ul>
          </div>
        </div>
        <p className="text-xs text-muted">{t('privacy')}</p>
      </aside>

      <div className="relative flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="flex w-full max-w-[440px] flex-col gap-6">
          <div className="lg:hidden"><Brand /></div>
          <Card padding="lg" className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-[30px] leading-tight [font-weight:var(--display-weight)]">{title}</h1>
              {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
            </div>
            {children}
          </Card>
          <div className="text-center text-sm text-muted">
            {footer ?? <Link href="/sign-in" className={authLink}>{t('back')}</Link>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden="true" className="flex size-[34px] items-center justify-center rounded-[11px] bg-primary text-on-primary"><Wine size={18} strokeWidth={1.8} /></span>
      <span className="font-display text-[26px] leading-none [font-weight:var(--display-weight)]">Vinerys</span>
    </span>
  );
}
