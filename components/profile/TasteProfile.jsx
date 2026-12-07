import Link from 'next/link';
import Badge from '@/components/ui/Badge';
import { cx, focusRing } from '@/components/ui/cx';
import { AROMA_CATEGORY_LABELS } from '@/utils/tasteProfile';

const TYPE_LABELS = { RED: 'roșu', WHITE: 'alb', ROSE: 'rosé', SPARKLING: 'spumant', DESSERT: 'desert', FORTIFIED: 'fortifiat' };
const reasonLabel = (r) => (r.kind === 'aroma' ? AROMA_CATEGORY_LABELS[r.key] : r.kind === 'type' ? TYPE_LABELS[r.key] : r.label);

// AI-011: ce îți place, învățat din ratinguri, degustări și consum; plus ce ai deschide acum
export default function TasteProfile({ data }) {
  const { profile, picks } = data ?? {};
  if (!profile?.evidence) {
    return <p className="text-[15px] text-muted">Dă note vinurilor sau notează degustări și îți învăț gusturile.</p>;
  }
  const groups = [
    ['Soiuri', profile.top.grape.map((e) => e.label)],
    ['Stil', [...profile.top.type.map((e) => TYPE_LABELS[e.key]), ...profile.top.aroma.map((e) => AROMA_CATEGORY_LABELS[e.key])]],
    ['Locuri', [...profile.top.region.map((e) => e.label), ...profile.top.country.map((e) => e.label)]],
  ].filter(([, items]) => items.length);
  return (
    <div className="flex flex-col gap-3 font-body">
      {!profile.confident && <p className="text-[13px] text-muted">Bazat pe {profile.evidence} {profile.evidence === 1 ? 'vin' : 'vinuri'}; devine mai precis cu fiecare degustare.</p>}
      {groups.map(([label, items]) => (
        <div key={label} className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">{label}</span>
          <ul className="flex flex-wrap gap-1.5">{items.map((item) => <li key={item}><Badge>{item}</Badge></li>)}</ul>
        </div>
      ))}
      {profile.avoid.length > 0 && (
        <p className="text-[13px] text-muted">Îți plac mai puțin: {profile.avoid.map(reasonLabel).join(', ')}.</p>
      )}
      {picks.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Din pivniță, pe gustul tău</span>
          <ul className="flex flex-col">
            {picks.map(({ wine, score, reasons }) => (
              <li key={wine.id} className="flex min-h-11 flex-wrap items-center gap-x-2 text-sm">
                <Link href={`/wines/${wine.id}`} className={cx('rounded-control font-semibold hover:text-[var(--link-hover)]', focusRing)}>
                  {wine.name}{wine.vintage ? ` ${wine.vintage}` : ''}
                </Link>
                <span className="text-muted">· {Math.round(score * 100)}% potrivire{reasons.length ? ` (${reasons.map(reasonLabel).join(', ')})` : ''}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
