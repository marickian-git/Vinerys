// Adăugare camera-first (DESIGN-007, #95): rezultatul scanării → ecranul de confirmare și datele vinului.
// Fără dependențe de server: rulează în panoul de confirmare.
import { WINE_COLORS, WINE_TYPES } from '../schemas/wine';

const TEXT_FIELDS = ['name', 'producer', 'country', 'region', 'subregion', 'servingTemperature', 'agingPotential', 'tastingNotes'];
const LIST_FIELDS = ['grapeVarieties', 'foodPairing', 'aromaProfile'];

// Datele vin din scanare (JSON de la AI, deja normalizat pe server), deci intrările sunt `any`
const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value).trim());
const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);
const year = (value: unknown): number | undefined => {
  const number = Number.parseInt(String(value), 10);
  return Number.isInteger(number) && number >= 1800 && number <= 2100 ? number : undefined;
};
const amount = (value: unknown): number | undefined => {
  const number = Number(value);
  return value !== null && value !== '' && Number.isFinite(number) && number >= 0 ? number : undefined;
};

/** Datele pentru WineInputSchema: câmpurile necunoscute (null) lipsesc, nu ajung ca null. */
export function scanToWine(data: any = {}, { quantity = 1, cellarLocation = '', labelImageUrl = '' }: { quantity?: number; cellarLocation?: string; labelImageUrl?: string } = {}) {
  const wine: Record<string, any> = { type: WINE_TYPES.includes(data.type) ? data.type : 'RED', quantity, isFavorite: false, status: 'IN_CELLAR' };
  for (const field of TEXT_FIELDS) {
    if (text(data[field])) wine[field] = text(data[field]);
  }
  for (const field of LIST_FIELDS) wine[field] = list(data[field]);
  if (WINE_COLORS.includes(data.color)) wine.color = data.color;

  const vintage = year(data.vintage);
  if (vintage && vintage <= new Date().getFullYear()) wine.vintage = vintage;
  const from = year(data.drinkFrom);
  const until = year(data.drinkUntil);
  if (until) wine.drinkUntil = until;
  if (from && (!until || from <= until)) wine.drinkFrom = from;
  const alcohol = amount(data.alcoholPercentage);
  if (alcohol !== undefined && alcohol <= 100) wine.alcoholPercentage = alcohol;
  const value = amount(data.estimatedValue);
  if (value !== undefined) wine.estimatedValue = value;

  if (text(cellarLocation)) wine.cellarLocation = text(cellarLocation);
  if (text(labelImageUrl)) wine.labelImageUrl = text(labelImageUrl);
  return wine;
}

/** Parametrii pentru formularul complet (/wines/add?…&fromScan=1), ca înainte de ecranul de confirmare. */
export function scanToFormParams(data: any = {}): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(data)) {
    if (value === null || value === undefined || value === '' || typeof value === 'object' && !Array.isArray(value)) continue;
    if (Array.isArray(value)) {
      if (value.length) params.set(key, value.join(', '));
    } else params.set(key, String(value));
  }
  params.set('fromScan', '1');
  return params;
}

const TYPE_LABEL: Record<string, string> = { RED: 'Roșu', WHITE: 'Alb', ROSE: 'Rosé', SPARKLING: 'Spumant', DESSERT: 'Desert', FORTIFIED: 'Fortifiat' };

/** Ce arată ecranul de confirmare: titlu, subtitlu, plăcile și acordul agenților. */
// Fereastra ca text românesc + același text pentru traduceri („scan.windowUntil” / interval simplu)
function windowOf(wine: any) {
  if (!wine.drinkUntil) return null;
  if (wine.drinkFrom && wine.drinkFrom < wine.drinkUntil) {
    const range = `${wine.drinkFrom}–${wine.drinkUntil}`;
    return { text: range, message: { key: 'range', values: { range } } };
  }
  return { text: `până în ${wine.drinkUntil}`, message: { key: 'windowUntil', values: { year: wine.drinkUntil } } };
}

/**
 * Ce arată ecranul de confirmare: titlu, subtitlu, plăcile și acordul agenților.
 * Textele românești (label, value, agreement, subtitle) rămân; `id`, `valueMessage`, `agreementMessage` și
 * `subtitleParts` sunt aceleași texte pentru traduceri (messages/*.json, „scan.*”).
 */
export function scanSummary(body: any = {}) {
  const data = body.data ?? {};
  const wine = scanToWine(data);
  const window = windowOf(wine);
  const facts = [
    window && { id: 'window', label: 'Fereastră', value: window.text, valueMessage: window.message },
    wine.servingTemperature && { id: 'serving', label: 'Servire', value: wine.servingTemperature },
    wine.aromaProfile.length > 0 && { id: 'aromas', label: 'Arome', value: wine.aromaProfile.slice(0, 2).join(', ') },
  ].filter(Boolean);

  const agreed = Array.isArray(body.providers) ? body.providers.length : 0;
  const failed = Array.isArray(body.providerErrors) ? body.providerErrors.length : 0;
  const total = agreed + failed;
  let agreement = null;
  let agreementMessage: { key: string; values?: Record<string, number> } | null = null;
  if (body.cached) {
    agreement = 'Recunoscută dintr-o scanare anterioară';
    agreementMessage = { key: 'cached' };
  } else if (agreed > 1) {
    agreement = `${agreed} din ${total} agenți AI sunt de acord`;
    agreementMessage = { key: 'agreed', values: { agreed, total } };
  } else if (agreed === 1) {
    agreement = failed ? `Citită de 1 agent AI din ${total}` : 'Citită de agentul AI';
    agreementMessage = failed ? { key: 'oneOf', values: { total } } : { key: 'one' };
  }

  const place = [wine.region, wine.country].filter(Boolean).join(', ');
  return {
    title: [wine.name, wine.producer].filter(Boolean).join(' · ') || 'Vin necunoscut',
    subtitle: [TYPE_LABEL[wine.type], wine.vintage, place].filter(Boolean).join(' · '),
    subtitleParts: { type: wine.type, vintage: wine.vintage ?? null, place: place || null },
    facts,
    agreement,
    agreementMessage,
    agents: { agreed, total },
    // Încrederea în identificare (0…1); sub prag, panoul recomandă verificarea în formular
    confidence: typeof data.confidence?.identity === 'number' ? data.confidence.identity : null,
  };
}

export const LOW_CONFIDENCE = 0.6;

/** Toate detaliile citite de AI, pentru „Vezi detaliile vinului” (doar ce s-a găsit). `id` / `valueMessage` = traduceri. */
export function scanDetails(data: any = {}) {
  const wine = scanToWine(data);
  const window = windowOf(wine);
  return [
    ['producer', 'Producător', wine.producer],
    ['type', 'Tip', TYPE_LABEL[wine.type], { key: 'type', values: { type: wine.type } }],
    ['vintage', 'An recoltă', wine.vintage],
    ['region', 'Regiune', [wine.region, wine.subregion].filter(Boolean).join(' · ')],
    ['country', 'Țară', wine.country],
    ['grapes', 'Soiuri', wine.grapeVarieties.join(', ')],
    ['alcohol', 'Alcool', wine.alcoholPercentage !== undefined ? `${wine.alcoholPercentage}%` : null],
    ['window', 'Fereastra de consum', window?.text, window?.message],
    ['serving', 'Servire', wine.servingTemperature],
    ['aging', 'Potențial de maturare', wine.agingPotential],
    ['aromas', 'Arome', wine.aromaProfile.join(', ')],
    ['pairings', 'Merge cu', wine.foodPairing.join(', ')],
    ['value', 'Valoare estimată', wine.estimatedValue !== undefined ? String(wine.estimatedValue) : null],
    // Modelul marchează notele SPECIFIC / INFERRED; păstrăm doar textul
    ['notes', 'Note de degustare', wine.tastingNotes?.replace(/^(SPECIFIC|INFERRED)\s*[:\-–]\s*/i, '')],
  ].filter(([, , value]) => value !== undefined && value !== null && value !== '')
    .map(([id, label, value, valueMessage]) => ({ id, label, value: String(value), ...(valueMessage && { valueMessage }) }));
}
