// CELLAR-4.7: un bon de cumpărături sau o poză cu mai multe sticle → mai multe vinuri deodată, cu prețul pe sticlă în lot.
// Funcții pure: prompt-ul, normalizarea răspunsului AI și potrivirea cu vinurile din pivniță.
import { CURRENCIES } from './currency';
import { foldKey } from './normalize';

export const RECEIPT_MAX_ITEMS = 40;
const TYPES = ['RED', 'WHITE', 'ROSE', 'SPARKLING', 'DESSERT', 'FORTIFIED'] as const;
const LANGUAGE_NAMES: Record<string, string> = { ro: 'Romanian', en: 'English' };

export type WineType = (typeof TYPES)[number];

export interface ReceiptItem {
  name: string;
  producer: string | null;
  vintage: number | null;
  type: WineType;
  quantity: number;
  unitPrice: number | null;
}

export interface Receipt {
  kind: 'receipt' | 'shelf';
  store: string | null;
  date: string | null;
  currency: string | null;
  items: ReceiptItem[];
}

export function receiptPrompt(language = 'ro', year = new Date().getFullYear()): string {
  return `Look at this photo. It is either a shopping RECEIPT / invoice, or a SHELF / table with several wine bottles.
List ONLY the wines (ignore food, bags, discounts, deposits, totals). Do not invent wines that are not visible.
Return ONLY JSON: {"kind":"receipt"|"shelf"|"none","store":null,"date":null,"currency":null,"items":[{"name":"","producer":null,"vintage":null,"type":"RED","quantity":1,"unitPrice":null}]}
- name: the wine name as it would appear on the label (expand receipt abbreviations when you are confident, e.g. "FET.NEAGRA" → "Fetească Neagră"); producer if recognisable.
- vintage: a year between 1900 and ${year}, or null. type: one of ${TYPES.join(', ')} (best guess from the name).
- quantity: bottles of that wine (receipt: the quantity column; shelf: how many identical bottles you see).
- unitPrice: price PER BOTTLE on a receipt (line total ÷ quantity), null for a shelf photo.
- store: the shop or winery name on a receipt; date: the receipt date as YYYY-MM-DD; currency: ISO code of the prices (e.g. RON, EUR).
- If there are no wines, return {"kind":"none","items":[]}. Write any descriptive text in ${LANGUAGE_NAMES[language] ?? 'Romanian'}.`;
}

const text = (value: unknown, max: number): string | null => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '') || null;

/** Răspunsul AI → { kind, store, date, currency, items }, cu valorile verificate; aruncă dacă nu e niciun vin. */
// raw = răspunsul AI, JSON nevalidat (de aici `any`)
export function normalizeReceipt(raw: any, { year = new Date().getFullYear() } = {}): Receipt {
  const items = (Array.isArray(raw?.items) ? raw.items : [])
    .map((item: any): ReceiptItem | null => {
      const name = text(item?.name, 120);
      if (!name || name.length < 2) return null;
      const vintage = Number.parseInt(item.vintage, 10);
      const quantity = Number.parseInt(item.quantity, 10);
      const price = Number(item.unitPrice);
      return {
        name,
        producer: text(item.producer, 120),
        vintage: vintage >= 1900 && vintage <= year ? vintage : null,
        type: TYPES.includes(item.type) ? (item.type as WineType) : 'RED',
        quantity: Number.isInteger(quantity) && quantity > 0 ? Math.min(quantity, 120) : 1,
        unitPrice: Number.isFinite(price) && price > 0 ? Math.round(price * 100) / 100 : null,
      };
    })
    .filter((item: ReceiptItem | null): item is ReceiptItem => item !== null)
    .slice(0, RECEIPT_MAX_ITEMS);
  if (!items.length) throw Object.assign(new Error('Nu am găsit vinuri în poză'), { providerStatus: 'NO_WINES' });
  const date = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) && !Number.isNaN(Date.parse(raw.date)) ? raw.date : null;
  const currency = typeof raw.currency === 'string' && CURRENCIES.includes(raw.currency.toUpperCase()) ? raw.currency.toUpperCase() : null;
  return { kind: raw.kind === 'shelf' ? 'shelf' : 'receipt', store: text(raw.store, 120), date, currency, items };
}

const nameKey = (value: unknown): string => foldKey(value).replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Vinul din pivniță care pare același: numele (fără diacritice) conține sau e conținut în celălalt, iar anul se potrivește
 * (sau lipsește pe una din părți). Întoarce { id, name, vintage } sau null.
 */
export function matchCellarWine(
  item: { name: string; vintage?: number | null },
  wines: { id: string; name: string; vintage?: number | null }[],
): { id: string; name: string; vintage: number | null } | null {
  const key = nameKey(item.name);
  if (key.length < 3) return null;
  const candidates = wines.filter((wine) => {
    const other = nameKey(wine.name);
    if (!other || !(other.includes(key) || key.includes(other))) return false;
    return !item.vintage || !wine.vintage || item.vintage === wine.vintage;
  });
  // Preferă potrivirea cu același an, apoi numele cel mai apropiat ca lungime
  const best = candidates.sort((a, b) => (Number(b.vintage === item.vintage) - Number(a.vintage === item.vintage))
    || Math.abs(nameKey(a.name).length - key.length) - Math.abs(nameKey(b.name).length - key.length))[0];
  return best ? { id: best.id, name: best.name, vintage: best.vintage ?? null } : null;
}
