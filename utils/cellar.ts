import { type Urgency, type UrgencyWine, byUrgency, urgencyOf, yearFraction } from './urgency';
import { WINE_COLORS } from './wineColor';

// Ecranul Pivniță (2.4): tipuri, sortare după urgență, bara ferestrei de consum. Funcții pure.

export interface WineTypeInfo {
  id: 'RED' | 'WHITE' | 'ROSE' | 'SPARKLING' | 'DESSERT' | 'FORTIFIED';
  label: string;
  plural: string;
  color: string;
}

export const TYPES: WineTypeInfo[] = [
  { id: 'RED', label: 'Roșu', plural: 'Roșii', color: WINE_COLORS.ruby },
  { id: 'WHITE', label: 'Alb', plural: 'Albe', color: WINE_COLORS.straw },
  { id: 'ROSE', label: 'Rosé', plural: 'Rosé', color: WINE_COLORS.rose },
  { id: 'SPARKLING', label: 'Spumant', plural: 'Spumante', color: WINE_COLORS.sparkling },
  { id: 'DESSERT', label: 'Desert', plural: 'Desert', color: WINE_COLORS.amber },
  { id: 'FORTIFIED', label: 'Fortifiat', plural: 'Fortifiate', color: WINE_COLORS.tawny },
];
export const TYPE_BY_ID: Record<string, WineTypeInfo> = Object.fromEntries(TYPES.map((type) => [type.id, type]));

export const STATUSES = [
  { id: 'IN_CELLAR', label: 'În pivniță' },
  { id: 'CONSUMED', label: 'Consumate' },
  { id: 'SOLD', label: 'Vândute' },
  { id: 'GIFTED', label: 'Dăruite' },
  { id: 'all', label: 'Toate, cu istoric' },
];

export const SORTS = [
  { id: 'urgency', label: 'Urgență' },
  { id: 'newest', label: 'Adăugate recent' },
  { id: 'name_asc', label: 'Nume (A–Z)' },
  { id: 'vintage_desc', label: 'An (nou → vechi)' },
  { id: 'vintage_asc', label: 'An (vechi → nou)' },
  { id: 'price_desc', label: 'Preț (mare → mic)' },
  { id: 'rating_desc', label: 'Rating' },
];

// Sticle pe tip, pentru inelul din antet și chip-urile de filtru
export function typeBreakdown(wines: { type?: string; quantity?: number | null }[]): (WineTypeInfo & { bottles: number })[] {
  const counts = new Map<string, number>();
  for (const wine of wines) if (wine.type) counts.set(wine.type, (counts.get(wine.type) ?? 0) + (wine.quantity ?? 0));
  return TYPES.filter((type) => (counts.get(type.id) ?? 0) > 0).map((type) => ({ ...type, bottles: counts.get(type.id) ?? 0 }));
}

export function sortByUrgency<W extends UrgencyWine>(wines: W[], now = new Date()): W[] {
  return byUrgency(wines, now).map((entry) => entry.wine);
}

// Eticheta scurtă din coloana „Rămas”; `message` ({ key, values }) e aceeași etichetă pentru traduceri („timeLeft.*”)
export interface TimeLeft {
  label: string;
  message: { key: string; values?: Record<string, number> };
  tone: Urgency['tone'];
  urgency: Urgency;
}

export function timeLeft(wine: UrgencyWine, now = new Date()): TimeLeft {
  const urgency = urgencyOf(wine, now);
  const months = urgency.monthsLeft ?? 0;
  let label: string;
  let message: TimeLeft['message'];
  switch (urgency.phase) {
    case 'unknown':
      label = '—';
      message = { key: 'unknown' };
      break;
    case 'past':
      label = 'Trecut';
      message = { key: 'past' };
      break;
    case 'opening':
    case 'young':
      label = `din ${wine.drinkFrom ?? wine.drinkUntil}`;
      message = { key: 'from', values: { year: (wine.drinkFrom ?? wine.drinkUntil) as number } };
      break;
    default:
      if (months < 12) {
        label = `${months} ${months === 1 ? 'lună' : 'luni'}`;
        message = { key: 'months', values: { count: months } };
      } else {
        label = `${Math.floor(months / 12)} ${months < 24 ? 'an' : 'ani'}`;
        message = { key: 'years', values: { count: Math.floor(months / 12) } };
      }
  }
  return { label, message, tone: urgency.tone, urgency };
}

// Bara ferestrei de consum pe o axă comună (ex. 2018–2034), cu marcajul „azi”
export function windowAxis(wines: UrgencyWine[], now = new Date()) {
  const years = wines.flatMap((wine) => [wine.drinkFrom, wine.drinkUntil]).filter((value): value is number => Number.isInteger(value));
  const year = now.getFullYear();
  const from = Math.min(year - 2, ...years);
  const to = Math.max(year + 3, ...years) + 1;
  const span = to - from;
  const position = (value: number): number => Math.min(1, Math.max(0, (value - from) / span));
  return {
    from,
    to: to - 1,
    today: position(yearFraction(now)),
    bar(wine: UrgencyWine): { start: number; end: number } | null {
      if (!Number.isInteger(wine.drinkUntil)) return null;
      // Number.isInteger de mai sus garantează că drinkUntil e număr
      const until = wine.drinkUntil as number;
      const start = Number.isInteger(wine.drinkFrom) ? (wine.drinkFrom as number) : until;
      return { start: position(start), end: position(until + 1) };
    },
  };
}
