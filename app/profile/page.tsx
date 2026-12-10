import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { BarChart3, CalendarDays, ListChecks, NotebookPen, Settings, Sparkles, TrendingUp, UtensilsCrossed } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import { cx, focusRing } from '@/components/ui/cx';
import BadgeGrid from '@/components/profile/BadgeGrid';
import ProfileEditForm from '@/components/profile/ProfileEditForm';
import TasteProfile from '@/components/profile/TasteProfile';
import { getBadges, getDashboardStats, getProfile, getTasteProfile } from '@/utils/actions';
import { formatMoney } from '@/utils/currency';
import { getDisplayImageUrl } from '@/utils/mediaUrl';

export async function generateMetadata() {
  const t = await getTranslations('profile');
  return { title: t('metaTitle') };
}

// Uneltele de colecționar nu au loc în meniu: se deschid de aici (utils/navigation.js le marchează sub Profil)
const TOOLS = [
  { id: 'pairing', href: '/pairing', icon: UtensilsCrossed },
  { id: 'planner', href: '/planner', icon: CalendarDays },
  { id: 'value', href: '/value', icon: TrendingUp },
  { id: 'lists', href: '/lists', icon: ListChecks },
  { id: 'tastings', href: '/tastings', icon: NotebookPen },
  { id: 'wrapped', href: '/wrapped', icon: Sparkles },
  { id: 'stats', href: '/stats', icon: BarChart3 },
  { id: 'settings', href: '/settings', icon: Settings },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card as="section" className="flex flex-col gap-3">
      <h2 className="font-display text-[24px] leading-tight [font-weight:var(--display-weight)]">{title}</h2>
      {children}
    </Card>
  );
}

export default async function ProfilePage() {
  let profile = null;
  let stats = { totalBottles: 0, totalWines: 0, totalValue: 0 } as Awaited<ReturnType<typeof getDashboardStats>>;
  let badges: Awaited<ReturnType<typeof getBadges>> = { badges: [], challenge: null };
  let taste = null;

  try {
    [profile, stats, badges, taste] = await Promise.all([getProfile(), getDashboardStats(), getBadges(), getTasteProfile()]);
  } catch { }

  if (!profile) return null;
  const t = await getTranslations('profile');
  const locale = await getLocale();

  const joinDate = new Date(profile.createdAt).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' });
  const initial = profile.name?.charAt(0).toUpperCase() || '?';
  const kpis = [
    [profile._count.wines, t('kpi.wines', { count: profile._count.wines })],
    [stats.totalBottles, t('kpi.bottles', { count: stats.totalBottles })],
    [stats.totalValue > 0 ? formatMoney(stats.totalValue, stats.currency, { decimals: 0 }) : '—', t('kpi.value')],
  ];

  return (
    <Page
      title={profile.name}
      subtitle={t('subtitle', { email: profile.email, date: joinDate })}
      action={<Button variant="secondary" size="sm" href="/settings" icon={<Settings size={16} aria-hidden="true" />}>{t('settings')}</Button>}
    >
      <div className="flex items-center gap-4">
        <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-chip font-display text-3xl [font-weight:var(--display-weight)]">
          {profile.image ? <img src={getDisplayImageUrl(profile.image, { width: 240 })} alt="" className="size-full object-cover" /> : initial}
        </span>
        <Badge tone="accent">{t.has(`roles.${profile.role}`) ? t(`roles.${profile.role}`) : profile.role}</Badge>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {kpis.map(([value, label], i) => (
          <div
            key={label}
            className="flex min-h-[96px] flex-col justify-between gap-2 rounded-card border border-border p-4 [backdrop-filter:var(--blur)]"
            style={{ background: `var(--kpi-${i + 1}-bg)`, color: `var(--kpi-${i + 1}-fg)` }}
          >
            <dd className="font-display text-[28px] leading-none [font-weight:var(--display-weight)]">{value}</dd>
            <dt className="text-[13px] font-semibold opacity-80">{label}</dt>
          </div>
        ))}
      </dl>

      <nav aria-label={t('toolsNav')} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {TOOLS.map(({ id, href, icon: Icon }) => (
          <Link
            key={href} href={href}
            className={cx('flex min-h-16 items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 hover:bg-chip [backdrop-filter:var(--blur)]', focusRing)}
          >
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-control bg-chip text-accent"><Icon size={20} /></span>
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold">{t(`tools.${id}.label`)}</span>
              <span className="text-[13px] text-muted">{t(`tools.${id}.hint`)}</span>
            </span>
          </Link>
        ))}
      </nav>

      <Section title={t('taste')}><TasteProfile data={taste} /></Section>
      <Section title={t('badges')}><BadgeGrid badges={badges.badges} challenge={badges.challenge} /></Section>
      <Section title={t('edit')}><ProfileEditForm profile={profile} /></Section>
    </Page>
  );
}
