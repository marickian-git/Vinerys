import { cx } from '@/components/ui/cx';

// SOCIAL-005: badge-urile cu nivel și progres spre următorul prag.
// Culorile de nivel (bronz, argint, aur, platină) sunt culori de date, ca ale vinurilor: aceleași în toate temele;
// apar doar ca bordură și punct, textul rămâne în culorile temei
const TIER_COLORS = [null, '#c8875a', '#a8afb9', '#d9a441', '#7fc4d8'];

export default function BadgeGrid({ badges = [], challenge = null }) {
  return (
    <div className="flex flex-col gap-3 font-body">
      {challenge && (
        <p className="text-[15px]">
          Următoarea provocare: <strong className="font-semibold">{challenge.icon} {challenge.name}</strong>, mai ai {challenge.next - challenge.value} până la nivelul {challenge.level + 1}.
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
              <span className="text-sm font-semibold">{badge.name}</span>
              <span className="flex items-center gap-1.5 text-xs text-muted">
                {tier && <span aria-hidden="true" className="size-2 rounded-full" style={{ background: tier }} />}
                {badge.tierName ?? 'Neînceput'} · {badge.value}{badge.next ? ` / ${badge.next}` : ''}
              </span>
              <div
                role="progressbar" aria-label={`${badge.name}: ${badge.value} din ${badge.next ?? badge.value}`}
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(badge.progress * 100)}
                className="mt-1 h-1 rounded-full bg-track"
              >
                <div className="h-1 rounded-full bg-accent" style={{ width: `${badge.progress * 100}%` }} />
              </div>
              <span className="mt-1 text-xs text-muted">{badge.description}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
