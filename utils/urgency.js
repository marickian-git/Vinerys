// Scor de urgență (HOME-001): cât de repede trebuie băută o sticlă, din fereastra de consum.
// Ordinea fazelor: trecut de vârf > iese anul ăsta > la vârf > intră curând > tânăr.
// În interiorul ferestrei ordonează după timpul rămas (22 din 24 de vinuri sunt „la vârf”, vezi DATA-REPORT).

// Anul fracționar: 8 octombrie 2026 → ~2026.77
export function yearFraction(date) {
  const year = date.getFullYear();
  const start = new Date(year, 0, 1);
  const end = new Date(year + 1, 0, 1);
  return year + (date - start) / (end - start);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * @returns {{ phase: 'past'|'closing'|'peak'|'opening'|'young'|'unknown', score: number,
 *   progress: number|null, monthsLeft: number|null, label: string, tone: 'urgent'|'soon'|'calm' }}
 */
export function urgencyOf(wine, now = new Date()) {
  const { drinkFrom, drinkUntil } = wine;
  if (!Number.isInteger(drinkUntil)) {
    return { phase: 'unknown', score: 0, progress: null, monthsLeft: null, label: 'Fără fereastră de consum', tone: 'calm' };
  }

  const today = yearFraction(now);
  const year = now.getFullYear();
  // Fereastra include tot anul drinkUntil
  const end = drinkUntil + 1;
  const start = Number.isInteger(drinkFrom) && drinkFrom <= drinkUntil ? drinkFrom : drinkUntil;
  const remaining = end - today;
  const monthsLeft = Math.max(0, Math.round(remaining * 12));
  const progress = clamp((today - start) / (end - start), 0, 1);
  // Mai multe sticle din același vin = trebuie începute mai devreme
  const stock = clamp((wine.quantity ?? 1) - 1, 0, 5) * 0.5;

  if (remaining <= 0) {
    const yearsPast = year - drinkUntil;
    return { phase: 'past', score: 95 + clamp(yearsPast, 0, 5) * 0.5 + stock * 0.1, progress: 1, monthsLeft: 0, label: `Trecut din ${drinkUntil}`, tone: 'urgent' };
  }
  if (drinkUntil === year) {
    return { phase: 'closing', score: 85 + (1 - remaining) * 8 + stock, progress, monthsLeft, label: 'Până în decembrie', tone: 'soon' };
  }
  if (today >= start) {
    // 40 (8+ ani rămași) → 80 (iese anul viitor)
    const score = 40 + 40 * (1 - clamp(remaining - 1, 0, 8) / 8) + stock;
    const label = monthsLeft <= 18 ? `~${monthsLeft} luni rămase` : `La vârf până în ${drinkUntil}`;
    return { phase: 'peak', score, progress, monthsLeft, label, tone: monthsLeft <= 18 ? 'soon' : 'calm' };
  }
  if (start - today <= 1) {
    return { phase: 'opening', score: 20 + stock, progress: 0, monthsLeft, label: `Intră la vârf în ${start}`, tone: 'calm' };
  }
  return { phase: 'young', score: 5, progress: 0, monthsLeft, label: `De păstrat până în ${start}`, tone: 'calm' };
}

// Cele mai urgente primele; la egalitate, vinul mai vechi
export function byUrgency(wines, now = new Date()) {
  return wines
    .map((wine) => ({ wine, urgency: urgencyOf(wine, now) }))
    .sort((a, b) => b.urgency.score - a.urgency.score || (a.wine.vintage ?? 9999) - (b.wine.vintage ?? 9999));
}
