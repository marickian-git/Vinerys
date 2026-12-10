import { useTranslations } from 'next-intl';
import { cx } from '@/components/ui/cx';
import type { EvaluatedBadge } from '@/utils/badges';

// SOCIAL-005: badge-urile cu nivel și progres spre următorul prag.
// Culorile de nivel (bronz, argint, aur, platină) sunt culori de date, ca ale vinurilor: aceleași în toate temele;
// apar doar ca bordură și punct, textul rămâne în culorile temei
const TIER_COLORS: (string | null)[] = [null, '#c8875a', '#a8afb9', '#d9a441', '#7fc4d8'];

export default function BadgeGrid({ badges = [], challenge = null }: { badges?: EvaluatedBadge[]; challenge?: EvaluatedBadge | null }) {
  const t = useTranslations('badges');
  const name = (badge: EvaluatedBadge) => (t.has(`items.${badge.id}.name`) ? t(`items.${badge.id}.name`) : badge.name);
  return (
    <div className="flex flex-col gap-3 font-body">
      {challenge && (
        <p className="text-[15px]">
          {t.rich('challenge', {
            icon: challenge.icon, name: name(challenge), left: (challenge.next ?? challenge.value) - challenge.value, level: challenge.level + 1,
            strong: (chunks) => <strong className="font-semibold">{chunks}</strong>,
          })}
        </p>
      )}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
        {badges.map((badge) => {
          const tier = TIER_COLORS[badge.level];
          return (
            <li
              key={badge.id}
              className={cx('flex flex-col gap-1 rounded-control border bg-inset p-3', tier ? 'border-solid' : 'border-dashed border-border')}
              style={tier ? { borderColor: tier } : undefined}
            >
              <span aria-hidden="true" className="text-2xl">{badge.icon}</span>
              <span className="text-sm font-semibold">{name(badge)}</span>
              <span className="flex items-center gap-1.5 text-xs text-muted">
                {tier && <span aria-hidden="true" className="size-2 rounded-full" style={{ background: tier }} />}
                {badge.level > 0 ? t(`tiers.${badge.level}`) : t('notStarted')} · {badge.value}{badge.next ? ` / ${badge.next}` : ''}
              </span>
              <div
                role="progressbar" aria-label={t('progress', { name: name(badge), value: badge.value, total: badge.next ?? badge.value })}
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(badge.progress * 100)}
                className="mt-1 h-1 rounded-full bg-track"
              >
                <div className="h-1 rounded-full bg-accent" style={{ width: `${badge.progress * 100}%` }} />
              </div>
              <span className="mt-1 text-xs text-muted">{t.has(`items.${badge.id}.description`) ? t(`items.${badge.id}.description`) : badge.description}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
