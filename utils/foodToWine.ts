// HOME-004 „Ce gătesc azi?”: preparat → top 3 sticle din pivniță. Scor = potrivire × urgență (+ puțin gust personal).
// Potrivirea vine de la AI când există agenți; altfel din asocierile salvate pe fiecare vin (foodPairing, completat la scanare).
import { drinkWindow } from './planner';
import { foldKey } from './normalize';

// 0 (poate aștepta) … 1 (de băut acum): trecut de vârf > ultimul an > spre finalul ferestrei > abia intrat > încă tânăr
export interface CellarWine {
  id: string;
  name: string;
  producer?: string | null;
  vintage?: number | null;
  type?: string;
  status?: string;
  quantity?: number | null;
  grapeVarieties?: string[];
  region?: string | null;
  country?: string | null;
  foodPairing?: string[];
  aromaProfile?: string[];
  drinkFrom?: number | null;
  drinkUntil?: number | null;
  agingPotential?: string | null;
}

export interface FoodPick {
  id: string;
  match: number;
  reason: string | null;
}

export function urgencyScore(wine: CellarWine, year = new Date().getFullYear()): number {
  const window = drinkWindow(wine);
  if (!window) return 0.4;
  if (window.until < year) return 1;
  if (window.until === year) return 0.9;
  if (window.from > year) return 0.15;
  const span = Math.max(1, window.until - window.from);
  return Number((0.45 + 0.4 * ((year - window.from) / span)).toFixed(3));
}

const STOP = new Set(['cu', 'si', 'și', 'de', 'la', 'in', 'în', 'pe', 'sau', 'din', 'a', 'al', 'ale', 'un', 'o', 'with', 'and', 'the', 'for']);
const words = (text: string): string[] => foldKey(text).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));

// Potrivire fără AI: cuvintele preparatului regăsite în asocierile vinului (cu rădăcină comună: „miel” ~ „mielul”)
const MATCH_REASON: Record<string, (text: string) => string> = {
  ro: (text) => `Se potrivește cu „${text}”`,
  en: (text) => `Pairs with “${text}”`,
};

export function heuristicMatch(dish: string, wine: CellarWine, language = 'ro'): { match: number; reason: string | null } {
  const dishWords = words(dish);
  if (!dishWords.length) return { match: 0, reason: null };
  const pairings = (wine.foodPairing ?? []).map((p) => ({ text: p, words: words(p) }));
  let best: { match: number; reason: string | null } = { match: 0, reason: null };
  for (const pairing of pairings) {
    const hits = dishWords.filter((w) => pairing.words.some((pw) => pw.startsWith(w.slice(0, 5)) || w.startsWith(pw.slice(0, 5))));
    const match = hits.length / dishWords.length;
    if (match > best.match) best = { match, reason: (MATCH_REASON[language] ?? MATCH_REASON.ro)(pairing.text) };
  }
  return best;
}

export function pairingCandidates(wines: CellarWine[]) {
  return wines
    .filter((w) => w.status === 'IN_CELLAR' && (w.quantity ?? 0) > 0)
    .map((w) => ({
      id: w.id, name: w.name, producer: w.producer, vintage: w.vintage, type: w.type, grapes: w.grapeVarieties,
      region: w.region, country: w.country, foodPairing: w.foodPairing, aromas: w.aromaProfile,
    }));
}

export function foodToWinePrompt(dish: string, candidates: unknown[], language = 'ro'): string {
  return `You are a sommelier choosing from the user's OWN cellar. Dish: ${JSON.stringify(dish)}.
Pick up to 3 wines that pair best, using ONLY ids from the list below. Rate each pairing "match" from 0 to 1 (1 = classic pairing).
Write "reason" as one short sentence in ${language === 'ro' ? 'Romanian' : 'English'}. Return ONLY JSON: {"picks":[{"id":"","match":0.0,"reason":""}]}
Cellar: ${JSON.stringify(candidates.slice(0, 80))}`;
}

// Validează răspunsul AI: doar id-uri existente în pivniță (nu inventăm vinuri), potriviri între 0 și 1
// raw = răspunsul AI, JSON nevalidat (de aici `any`)
export function normalizeFoodPicks(raw: any, candidateIds: string[]): { picks: FoodPick[] } {
  const ids = new Set(candidateIds);
  const picks = (Array.isArray(raw?.picks) ? raw.picks : [])
    .filter((p: any) => ids.has(p?.id))
    .map((p: any): FoodPick => ({ id: p.id, match: Math.max(0, Math.min(1, Number(p.match) || 0)), reason: typeof p.reason === 'string' ? p.reason.trim().slice(0, 200) : '' }))
    .filter((p: FoodPick, index: number, all: FoodPick[]) => all.findIndex((x) => x.id === p.id) === index);
  if (!picks.length) throw Object.assign(new Error('Răspuns AI fără vinuri din pivniță'), { providerStatus: 'INVALID_RESULT' });
  return { picks };
}

// Clasamentul final: potrivire × (0.6 + 0.4 × urgență) × (0.9 + 0.2 × gust), top 3
export function rankPicks<W extends CellarWine>(picks: FoodPick[], wines: W[], { taste = (_wine: W) => 0.5, year }: { taste?: (wine: W) => number; year?: number } = {}) {
  const byId = new Map(wines.map((w) => [w.id, w]));
  return picks
    .filter((p) => p.match > 0 && byId.has(p.id))
    .map((p) => {
      const wine = byId.get(p.id) as W;
      const urgency = urgencyScore(wine, year);
      const score = p.match * (0.6 + 0.4 * urgency) * (0.9 + 0.2 * taste(wine));
      return { wine, match: p.match, urgency, score: Number(score.toFixed(3)), reason: p.reason };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

// AI-003: poza farfuriei → numele felului de mâncare (apoi același flux ca la text)
export function dishFromPhotoPrompt(language = 'ro'): string {
  return `Look at this photo. If it shows food or a dish, name it the way a waiter would, in ${language === 'ro' ? 'Romanian' : 'English'}, with the main ingredient and cooking method (e.g. "miel la cuptor cu rozmarin"). Return ONLY JSON: {"isFood":true,"dish":"","confidence":0.0}. If it is not food, return {"isFood":false,"dish":"","confidence":0}.`;
}

export function normalizeDish(raw: any): { dish: string; confidence: number } {
  if (raw?.isFood === false) throw Object.assign(new Error('Poza nu pare să arate mâncare'), { providerStatus: 'NOT_FOOD' });
  const dish = typeof raw?.dish === 'string' ? raw.dish.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  if (dish.length < 3) throw Object.assign(new Error('Răspuns AI fără fel de mâncare'), { providerStatus: 'INVALID_RESULT' });
  return { dish, confidence: Math.max(0, Math.min(1, Number(raw.confidence) || 0)) };
}
