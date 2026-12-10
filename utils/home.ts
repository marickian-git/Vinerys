import { type Urgency, byUrgency, yearFraction } from './urgency';
import { wineColor } from './wineColor';

// Datele ecranului Acasă (2.4), calculate din sticlele aflate în pivniță. Funcție pură: testabilă fără DB.

const DRINKABLE = new Set(['past', 'closing', 'peak']);
const MAX_SUGGESTIONS = 5;
const MAX_SOON = 6;
const MAX_STRIP = 60;

export interface HomeWine {
  id: string;
  name: string;
  vintage?: number | null;
  producer?: string | null;
  region?: string | null;
  country?: string | null;
  type?: string;
  color?: string | null;
  cellarLocation?: string | null;
  status?: string;
  quantity: number;
  drinkFrom?: number | null;
  drinkUntil?: number | null;
  foodPairing?: string[];
  servingTemperature?: string | null;
  estimatedValue?: number | null;
}

// „Frigider ” și „frigider” sunt aceeași zonă (DATA-010 va normaliza la salvare)
function zoneKey(value: string): string {
  return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function wineTitle(wine: { name: string; vintage?: number | null }): string {
  return [wine.name, wine.vintage].filter(Boolean).join(' ');
}

export function wineMeta(wine: Pick<HomeWine, 'producer' | 'region' | 'country' | 'cellarLocation'>): string {
  return [wine.producer, wine.region || wine.country, wine.cellarLocation?.trim()].filter(Boolean).join(' · ');
}

function present(entry: { wine: HomeWine; urgency: Urgency }, now: Date) {
  const { wine, urgency } = entry;
  return {
    id: wine.id,
    title: wineTitle(wine),
    name: wine.name,
    vintage: wine.vintage,
    meta: wineMeta(wine),
    quantity: wine.quantity,
    drinkFrom: wine.drinkFrom,
    drinkUntil: wine.drinkUntil,
    pairings: (wine.foodPairing ?? []).filter(Boolean).slice(0, 2),
    temperature: wine.servingTemperature?.trim() || null,
    color: wineColor(wine, now.getFullYear()),
    urgency,
  };
}

export function buildHome(wines: HomeWine[], now = new Date()) {
  const inCellar = wines.filter((wine) => wine.status === 'IN_CELLAR' && wine.quantity > 0);
  const ranked = byUrgency(inCellar, now);
  const drinkable = ranked.filter((entry) => DRINKABLE.has(entry.urgency.phase));

  // Recomandarea: cele mai urgente vinuri bune de băut; dacă nu e niciunul, cele mai apropiate de fereastră
  const suggestions = (drinkable.length ? drinkable : ranked).slice(0, MAX_SUGGESTIONS).map((entry) => present(entry, now));

  // „De băut curând”: trecute, care ies anul ăsta sau anul viitor
  const nextYear = now.getFullYear() + 1;
  // drinkable conține doar faze cu fereastră (past / closing / peak), deci drinkUntil există
  const soonAll = drinkable.filter((entry) => (entry.wine.drinkUntil as number) <= nextYear);
  const soon = soonAll.filter((entry) => entry.wine.id !== suggestions[0]?.id).slice(0, MAX_SOON).map((entry) => present(entry, now));

  const bottles = inCellar.reduce((sum, wine) => sum + wine.quantity, 0);
  const valued = inCellar.filter((wine) => (wine.estimatedValue ?? 0) > 0);
  const countries = new Set(inCellar.filter((wine) => wine.country?.trim()).map((wine) => zoneKey(wine.country as string)));

  // Portretul pivniței: o bară pe sticlă, înălțimea = cât mai poate aștepta (stânga: de băut acum)
  const today = yearFraction(now);
  const bottlesByWait = ranked
    .filter((entry) => Number.isInteger(entry.wine.drinkUntil))
    .flatMap((entry) => Array.from({ length: entry.wine.quantity }, () => entry))
    .slice(0, MAX_STRIP);
  const lastYear = Math.max(nextYear, ...bottlesByWait.map((entry) => entry.wine.drinkUntil as number));
  const span = lastYear + 1 - today;
  const strip = bottlesByWait.map((entry, index) => ({
    key: `${entry.wine.id}-${index}`,
    color: wineColor(entry.wine, now.getFullYear()).hex,
    height: Math.max(0.08, Math.min(1, ((entry.wine.drinkUntil as number) + 1 - today) / span)),
    title: `${wineTitle(entry.wine)}: ${entry.urgency.label}`,
  }));

  const zones = new Map<string, { label: string; bottles: number }>();
  for (const wine of inCellar) {
    const label = wine.cellarLocation?.trim() || 'Fără loc';
    const key = zoneKey(label);
    const zone = zones.get(key) ?? { label, bottles: 0 };
    zone.bottles += wine.quantity;
    zones.set(key, zone);
  }

  return {
    suggestions,
    soon,
    soonCount: soonAll.length,
    kpis: {
      bottles,
      wines: inCellar.length,
      soonBottles: soonAll.reduce((sum, entry) => sum + entry.wine.quantity, 0),
      soonUntil: nextYear,
      value: valued.length ? valued.reduce((sum, wine) => sum + (wine.estimatedValue ?? 0) * wine.quantity, 0) : null,
      countries: countries.size,
    },
    strip,
    stripUntil: lastYear,
    zones: [...zones.values()].sort((a, b) => b.bottles - a.bottles),
  };
}

// Salutul din antet, în ora României (serverul poate rula în UTC). `kicker` și `title` sunt textele românești;
// `weekday` (în limba cerută), `moment` și `evening` sunt piesele din care interfața compune salutul tradus („home.*”)
export function greeting(now = new Date(), timeZone = 'Europe/Bucharest', locale = 'ro') {
  type Moment = 'night' | 'evening' | 'morning' | 'afternoon';
  const hourPart = new Intl.DateTimeFormat('ro-RO', { timeZone, hour: 'numeric', hourCycle: 'h23' })
    .formatToParts(now)
    .find((part) => part.type === 'hour');
  const hour = Number(hourPart?.value);
  const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
  const weekdayIn = (lang: string): string => capitalize(new Intl.DateTimeFormat(lang, { timeZone, weekday: 'long' }).format(now));
  const evening = hour >= 17 || hour < 5;
  const moment: Moment = evening ? (hour >= 23 || hour < 5 ? 'night' : 'evening') : hour < 12 ? 'morning' : 'afternoon';
  const MOMENT_RO: Record<Moment, string> = { night: 'noaptea', evening: 'seara', morning: 'dimineața', afternoon: 'după-amiaza' };
  return {
    kicker: `${weekdayIn('ro-RO')} ${MOMENT_RO[moment]}`,
    title: evening ? 'Ce bem diseară?' : 'Ce bem azi?',
    weekday: weekdayIn(locale),
    moment,
    evening,
  };
}
