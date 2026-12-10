import Link from 'next/link';
import { useTranslations } from 'next-intl';
import Badge from '@/components/ui/Badge';
import { cx, focusRing } from '@/components/ui/cx';
import type { tasteProfileFor } from '@/server/taste';
import type { FeatureScore } from '@/utils/tasteProfile';

// AI-011: ce îți place, învățat din ratinguri, degustări și consum; plus ce ai deschide acum
export default function TasteProfile({ data }: { data: Awaited<ReturnType<typeof tasteProfileFor>> | null }) {
  const t = useTranslations('taste');
  const reasonLabel = (r: Pick<FeatureScore, 'kind' | 'key' | 'label'>) => (r.kind === 'aroma' ? t(`aromas.${r.key}`) : r.kind === 'type' ? t(`types.${r.key}`) : r.label ?? r.key);
  const profile = data?.profile;
  const picks = data?.picks ?? [];
  if (!profile?.evidence) {
    return <p className="text-[15px] text-muted">{t('empty')}</p>;
  }
  const groups = ([
    [t('grapes'), profile.top.grape.map((e) => e.label)],
    [t('style'), [...profile.top.type.map((e) => t(`types.${e.key}`)), ...profile.top.aroma.map((e) => t(`aromas.${e.key}`))]],
    [t('places'), [...profile.top.region.map((e) => e.label), ...profile.top.country.map((e) => e.label)]],
  ] as [string, string[]][]).filter(([, items]) => items.length);
  return (
    <div className="flex flex-col gap-3 font-body">
      {!profile.confident && <p className="text-[13px] text-muted">{t('basedOn', { count: profile.evidence })}</p>}
      {groups.map(([label, items]) => (
        <div key={label} className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">{label}</span>
          <ul className="flex flex-wrap gap-1.5">{items.map((item) => <li key={item}><Badge>{item}</Badge></li>)}</ul>
        </div>
      ))}
      {profile.avoid.length > 0 && (
        <p className="text-[13px] text-muted">{t('avoid', { list: profile.avoid.map(reasonLabel).join(', ') })}</p>
      )}
      {picks.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">{t('picks')}</span>
          <ul className="flex flex-col">
            {picks.map(({ wine, score, reasons }) => (
              <li key={wine.id} className="flex min-h-11 flex-wrap items-center gap-x-2 text-sm">
                <Link href={`/wines/${wine.id}`} className={cx('rounded-control font-semibold hover:text-[var(--link-hover)]', focusRing)}>
                  {wine.name}{wine.vintage ? ` ${wine.vintage}` : ''}
                </Link>
                <span className="text-muted">{t('match', { percent: Math.round(score * 100) })}{reasons.length ? t('reasons', { list: reasons.map(reasonLabel).join(', ') }) : ''}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
