// HOME-006: planul de weekend. Vineri, sâmbătă, duminică: câte un vin (cele mai urgente, apoi pe gustul tău),
// cu mâncarea din asocierile lui și temperatura de servire. Fără AI: rapid, gratuit, previzibil.
import { type CellarWine, urgencyScore } from './foodToWine';
import { translatorFor } from './translator';

const DAYS = ['Vineri', 'Sâmbătă', 'Duminică'];
// Data locală (nu toISOString, care ar muta ziua în fusurile orare din fața UTC)
const localDate = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Vinerea săptămânii curente (sau cea care tocmai a trecut, dacă e weekend)
export function weekendStart(now = new Date()): Date {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = date.getDay(); // 0 = duminică … 5 = vineri, 6 = sâmbătă
  const offset = day === 0 ? -2 : day === 6 ? -1 : 5 - day;
  date.setDate(date.getDate() + offset);
  return date;
}

export function weekKey(now = new Date()): string {
  const friday = weekendStart(now);
  return `weekend:${localDate(friday)}`;
}

export interface WeekendWine extends CellarWine {
  cellarLocation?: string | null;
  servingTemperature?: string | null;
}

export interface WeekendItem {
  day: string;
  date: string;
  wine: { id: string; name: string; vintage: number | null; type?: string; cellarLocation: string | null };
  food: string | null;
  servingTemperature: string | null;
  urgent: boolean;
}

export function buildWeekendPlan(
  wines: WeekendWine[],
  { now = new Date(), taste = () => 0.5 }: { now?: Date; taste?: (wine: WeekendWine) => number } = {},
): WeekendItem[] {
  const year = now.getFullYear();
  const friday = weekendStart(now);
  const picks = wines
    .filter((w) => w.status === 'IN_CELLAR' && (w.quantity ?? 0) > 0)
    .map((w) => ({ wine: w, score: urgencyScore(w, year) * 0.7 + taste(w) * 0.3 }))
    .sort((a, b) => b.score - a.score)
    // Variație: nu același tip trei seri la rând, dacă există alternative
    .reduce((chosen: { wine: WeekendWine; score: number }[], item) => {
      if (chosen.length >= 3) return chosen;
      const sameType = chosen.filter((c) => c.wine.type === item.wine.type).length;
      return sameType >= 2 ? chosen : [...chosen, item];
    }, []);
  return picks.map(({ wine }, index) => {
    const date = new Date(friday);
    date.setDate(friday.getDate() + index);
    return {
      day: DAYS[index],
      date: localDate(date),
      wine: { id: wine.id, name: wine.name, vintage: wine.vintage ?? null, type: wine.type, cellarLocation: wine.cellarLocation ?? null },
      food: wine.foodPairing?.[0] ?? null,
      servingTemperature: wine.servingTemperature ?? null,
      urgent: urgencyScore(wine, year) >= 0.9,
    };
  });
}

// locale vine din user.locale, care poate fi null (cont fără limbă salvată); toLocaleLowerCase(null) aruncă
export function weekendNotification(plan: WeekendItem[], now = new Date(), userLocale: string | null = 'ro') {
  if (!plan.length) return null;
  const locale = userLocale ?? 'ro';
  const t = translatorFor(locale, 'push');
  const [first] = plan;
  const name = [first.wine.name, first.wine.vintage].filter(Boolean).join(' ');
  return {
    key: weekKey(now),
    title: t('weekendTitle'),
    body: `${t('weekendOpen', { name })}${first.food ? t('weekendFood', { food: first.food.toLocaleLowerCase(locale) }) : ''}.${plan.length > 1 ? t('weekendMore', { count: plan.length - 1 }) : ''}`,
    url: '/planner',
  };
}
