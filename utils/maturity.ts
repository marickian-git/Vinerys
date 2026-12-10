// Curba de maturitate (DESIGN-005, #93): tânăr → crește → vârf (fereastra de consum) → declin, cu marcajul „azi”.
// Forma e orientativă: știm doar fereastra de consum (și anul recoltei), nu o curbă reală de degustare.
import { yearFraction } from './urgency';

const SAMPLES = 64;

// Tranziție lină 0 → 1 (smoothstep)
function ease(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

const round = (value: number): number => Math.round(value * 10) / 10;

export type MaturityPhase = 'young' | 'rising' | 'peak' | 'past';

export interface MaturityCurve {
  from: number;
  to: number;
  peakStart: number;
  peakEnd: number;
  path: string;
  area: string;
  peak: { x: number; w: number };
  today: { x: number; y: number };
  ticks: { x: number; label: string }[];
  label: string;
  /** Același text pentru traduceri („maturity.label”, „maturity.phase.*”) */
  message: { window: string; phase: MaturityPhase };
}

export function maturityCurve(
  wine: { drinkFrom?: number | null; drinkUntil?: number | null; vintage?: number | null },
  now = new Date(),
  { width = 320, height = 72 } = {},
): MaturityCurve | null {
  const { drinkFrom, drinkUntil, vintage } = wine;
  if (!Number.isInteger(drinkUntil)) return null;

  const peakStart = Number.isInteger(drinkFrom) && drinkFrom <= drinkUntil ? drinkFrom : drinkUntil;
  // Fereastra include tot anul drinkUntil
  const peakEnd = drinkUntil + 1;
  const today = yearFraction(now);
  const rise = Number.isInteger(vintage) && vintage < peakStart ? vintage : peakStart - 3;
  const from = Math.min(rise, Math.floor(today) - 1);
  const to = Math.max(peakEnd + 3, Math.ceil(today) + 2);

  const top = 6;
  const base = height - 6;
  const x = (year: number): number => ((year - from) / (to - from)) * width;
  const level = (year: number): number => {
    if (year <= rise) return 0;
    if (year < peakStart) return ease((year - rise) / (peakStart - rise));
    if (year <= peakEnd) return 1;
    // După vârf vinul nu dispare: coboară spre un sfert din înălțime
    return 1 - 0.75 * ease((year - peakEnd) / (to - peakEnd));
  };
  const y = (year: number): number => base - level(year) * (base - top);

  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const year = from + ((to - from) * i) / SAMPLES;
    return `${round(x(year))} ${round(y(year))}`;
  });
  const path = `M${points.join(' L')}`;
  const todayYear = Math.min(to, Math.max(from, today));

  const tickYears = [...new Set([from, peakStart, drinkUntil, to])];
  const ticks = tickYears.map((year) => ({
    // Etichetele de la margini nu ies din grafic
    x: round(Math.min(width - 14, Math.max(14, x(year === drinkUntil ? peakEnd : year)))),
    label: String(year),
  }));

  let phaseKey: MaturityPhase;
  if (today < rise) phaseKey = 'young';
  else if (today < peakStart) phaseKey = 'rising';
  else if (today < peakEnd) phaseKey = 'peak';
  else phaseKey = 'past';
  const PHASE_RO: Record<MaturityPhase, string> = { young: 'încă foarte tânăr', rising: 'se maturizează', peak: 'la vârf', past: 'trecut de vârf' };

  const window = peakStart === drinkUntil ? `${drinkUntil}` : `${peakStart}–${drinkUntil}`;
  return {
    from,
    to,
    peakStart,
    peakEnd,
    path,
    area: `${path} L${width} ${base} L0 ${base} Z`,
    peak: { x: round(x(peakStart)), w: round(x(peakEnd) - x(peakStart)) },
    today: { x: round(x(todayYear)), y: round(y(todayYear)) },
    ticks,
    label: `Curba de maturitate: la vârf în ${window}; azi e ${PHASE_RO[phaseKey]}`,
    // Același text pentru traduceri („maturity.label”, „maturity.phase.*”)
    message: { window, phase: phaseKey },
  };
}
