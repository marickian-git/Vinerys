// Adăugare camera-first (DESIGN-007, #95): rezultatul scanării → ecranul de confirmare și datele vinului.
// Fără dependențe de server: rulează în panoul de confirmare.
import { WINE_COLORS, WINE_TYPES } from '../schemas/wine';

const TEXT_FIELDS = ['name', 'producer', 'country', 'region', 'subregion', 'servingTemperature', 'agingPotential', 'tastingNotes'];
const LIST_FIELDS = ['grapeVarieties', 'foodPairing', 'aromaProfile'];

const text = (value) => (value === null || value === undefined ? '' : String(value).trim());
const list = (value) => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);
const year = (value) => {
  const number = Number.parseInt(value, 10);
  return Number.isInteger(number) && number >= 1800 && number <= 2100 ? number : undefined;
};
const amount = (value) => {
  const number = Number(value);
  return value !== null && value !== '' && Number.isFinite(number) && number >= 0 ? number : undefined;
};

/** Datele pentru WineInputSchema: câmpurile necunoscute (null) lipsesc, nu ajung ca null. */
export function scanToWine(data = {}, { quantity = 1, cellarLocation = '', labelImageUrl = '' } = {}) {
  const wine = { type: WINE_TYPES.includes(data.type) ? data.type : 'RED', quantity, isFavorite: false, status: 'IN_CELLAR' };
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
export function scanToFormParams(data = {}) {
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

const TYPE_LABEL = { RED: 'Roșu', WHITE: 'Alb', ROSE: 'Rosé', SPARKLING: 'Spumant', DESSERT: 'Desert', FORTIFIED: 'Fortifiat' };

/** Ce arată ecranul de confirmare: titlu, subtitlu, plăcile și acordul agenților. */
export function scanSummary(body = {}) {
  const data = body.data ?? {};
  const wine = scanToWine(data);
  const window = wine.drinkUntil
    ? (wine.drinkFrom && wine.drinkFrom < wine.drinkUntil ? `${wine.drinkFrom}–${wine.drinkUntil}` : `până în ${wine.drinkUntil}`)
    : null;
  const facts = [
    window && { label: 'Fereastră', value: window },
    wine.servingTemperature && { label: 'Servire', value: wine.servingTemperature },
    wine.aromaProfile.length > 0 && { label: 'Arome', value: wine.aromaProfile.slice(0, 2).join(', ') },
  ].filter(Boolean);

  const agreed = Array.isArray(body.providers) ? body.providers.length : 0;
  const failed = Array.isArray(body.providerErrors) ? body.providerErrors.length : 0;
  let agreement = null;
  if (body.cached) agreement = 'Recunoscută dintr-o scanare anterioară';
  else if (agreed > 1) agreement = `${agreed} din ${agreed + failed} agenți AI sunt de acord`;
  else if (agreed === 1) agreement = failed ? `Citită de 1 agent AI din ${agreed + failed}` : 'Citită de agentul AI';

  return {
    title: [wine.name, wine.producer].filter(Boolean).join(' · ') || 'Vin necunoscut',
    subtitle: [TYPE_LABEL[wine.type], wine.vintage, [wine.region, wine.country].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
    facts,
    agreement,
    agents: { agreed, total: agreed + failed },
    // Încrederea în identificare (0…1); sub prag, panoul recomandă verificarea în formular
    confidence: typeof data.confidence?.identity === 'number' ? data.confidence.identity : null,
  };
}

export const LOW_CONFIDENCE = 0.6;

/** Toate detaliile citite de AI, ca perechi etichetă–valoare, pentru „Vezi detaliile vinului” (doar ce s-a găsit). */
export function scanDetails(data = {}) {
  const wine = scanToWine(data);
  const window = wine.drinkUntil
    ? (wine.drinkFrom && wine.drinkFrom < wine.drinkUntil ? `${wine.drinkFrom}–${wine.drinkUntil}` : `până în ${wine.drinkUntil}`)
    : null;
  return [
    ['Producător', wine.producer],
    ['Tip', TYPE_LABEL[wine.type]],
    ['An recoltă', wine.vintage],
    ['Regiune', [wine.region, wine.subregion].filter(Boolean).join(' · ')],
    ['Țară', wine.country],
    ['Soiuri', wine.grapeVarieties.join(', ')],
    ['Alcool', wine.alcoholPercentage !== undefined ? `${wine.alcoholPercentage}%` : null],
    ['Fereastra de consum', window],
    ['Servire', wine.servingTemperature],
    ['Potențial de maturare', wine.agingPotential],
    ['Arome', wine.aromaProfile.join(', ')],
    ['Merge cu', wine.foodPairing.join(', ')],
    ['Valoare estimată', wine.estimatedValue !== undefined ? String(wine.estimatedValue) : null],
    // Modelul marchează notele SPECIFIC / INFERRED; păstrăm doar textul
    ['Note de degustare', wine.tastingNotes?.replace(/^(SPECIFIC|INFERRED)\s*[:\-–]\s*/i, '')],
  ].filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([label, value]) => ({ label, value: String(value) }));
}
