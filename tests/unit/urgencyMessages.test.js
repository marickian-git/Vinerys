import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import en from '@/messages/en.json';
import ro from '@/messages/ro.json';
import { timeLeft } from '@/utils/cellar';
import { urgencyOf } from '@/utils/urgency';

const NOW = new Date(2026, 9, 8);
// Câte un vin pentru fiecare fază (și pentru fiecare formă a etichetei scurte)
const WINES = [
  {},
  { drinkFrom: 2014, drinkUntil: 2020 },
  { drinkFrom: 2020, drinkUntil: 2026 },
  { drinkFrom: 2022, drinkUntil: 2027 },
  { drinkFrom: 2024, drinkUntil: 2028 },
  { drinkFrom: 2024, drinkUntil: 2034 },
  { drinkFrom: 2027, drinkUntil: 2032 },
  { drinkFrom: 2031, drinkUntil: 2040 },
];
const tr = (messages, namespace) => createTranslator({ locale: messages === ro ? 'ro' : 'en', messages, namespace });

// I18N: textul tradus în română e identic cu eticheta veche (label); engleza are aceleași chei
describe('urgența și „Rămas” în ambele limbi', () => {
  it('urgency.*: româna reproduce label-ul, engleza există pentru fiecare fază', () => {
    const roT = tr(ro, 'urgency');
    const enT = tr(en, 'urgency');
    for (const wine of WINES) {
      const urgency = urgencyOf(wine, NOW);
      expect(roT(urgency.message.key, urgency.message.values)).toBe(urgency.label);
      expect(enT(urgency.message.key, urgency.message.values)).not.toBe('');
    }
    expect(enT('peakMonths', { months: 3 })).toBe('~3 months left');
  });

  it('timeLeft.*: româna reproduce label-ul, cu plural corect', () => {
    const roT = tr(ro, 'timeLeft');
    const enT = tr(en, 'timeLeft');
    for (const wine of WINES) {
      const left = timeLeft(wine, NOW);
      expect(roT(left.message.key, left.message.values)).toBe(left.label);
    }
    expect(enT('months', { count: 1 })).toBe('1 month');
    expect(enT('years', { count: 5 })).toBe('5 years');
    expect(roT('months', { count: 1 })).toBe('1 lună');
  });
});

describe('curba de maturitate în ambele limbi', () => {
  it('româna reproduce label-ul pentru fiecare fază', async () => {
    const { maturityCurve } = await import('@/utils/maturity');
    const roT = tr(ro, 'maturity');
    const enT = tr(en, 'maturity');
    for (const wine of WINES.filter((w) => w.drinkUntil)) {
      const curve = maturityCurve({ vintage: 2012, ...wine }, NOW);
      const values = { window: curve.message.window, phase: roT(`phase.${curve.message.phase}`) };
      expect(roT('label', values)).toBe(curve.label);
      expect(enT('label', { window: curve.message.window, phase: enT(`phase.${curve.message.phase}`) })).toMatch(/^Maturity curve/);
    }
  });
});
