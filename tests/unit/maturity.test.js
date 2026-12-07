import { describe, expect, it } from 'vitest';
import { maturityCurve } from '@/utils/maturity';

const NOW = new Date(2026, 9, 8); // 8 octombrie 2026
const W = 320;
const H = 72;

describe('maturityCurve', () => {
  it('fără fereastră de consum nu desenează nimic', () => {
    expect(maturityCurve({ drinkFrom: 2020 }, NOW)).toBeNull();
  });

  it('la vârf: marcajul „azi” stă pe platou, în dreptunghiul ferestrei', () => {
    const curve = maturityCurve({ vintage: 2016, drinkFrom: 2024, drinkUntil: 2026 }, NOW, { width: W, height: H });
    expect(curve.from).toBe(2016);
    expect(curve.to).toBe(2030);
    expect(curve.today.y).toBe(6);
    expect(curve.today.x).toBeGreaterThan(curve.peak.x);
    expect(curve.today.x).toBeLessThan(curve.peak.x + curve.peak.w);
    expect(curve.label).toBe('Curba de maturitate: la vârf în 2024–2026; azi e la vârf');
    expect(curve.ticks.map((tick) => tick.label)).toEqual(['2016', '2024', '2026', '2030']);
  });

  it('tânăr: marcajul e sub vârf, pe panta care urcă', () => {
    const curve = maturityCurve({ vintage: 2022, drinkFrom: 2030, drinkUntil: 2040 }, NOW, { width: W, height: H });
    expect(curve.today.y).toBeGreaterThan(6);
    expect(curve.today.x).toBeLessThan(curve.peak.x);
    expect(curve.label).toMatch(/se maturizează$/);
  });

  it('trecut de vârf: axa se întinde până după azi, iar curba coboară', () => {
    const curve = maturityCurve({ vintage: 2010, drinkFrom: 2014, drinkUntil: 2020 }, NOW, { width: W, height: H });
    expect(curve.to).toBeGreaterThanOrEqual(2028);
    expect(curve.today.x).toBeGreaterThan(curve.peak.x + curve.peak.w);
    expect(curve.today.y).toBeGreaterThan(6);
    expect(curve.label).toMatch(/trecut de vârf$/);
  });

  it('fără an de recoltă, panta începe cu 3 ani înainte de vârf', () => {
    const curve = maturityCurve({ drinkFrom: 2028, drinkUntil: 2032 }, NOW, { width: W, height: H });
    expect(curve.from).toBe(2025);
  });

  it('drinkFrom după drinkUntil e ignorat (vârful e doar anul drinkUntil)', () => {
    const curve = maturityCurve({ drinkFrom: 2030, drinkUntil: 2027 }, NOW, { width: W, height: H });
    expect(curve.peakStart).toBe(2027);
    expect(curve.label).toContain('la vârf în 2027;');
  });

  it('drumul rămâne în interiorul graficului', () => {
    const curve = maturityCurve({ vintage: 2016, drinkFrom: 2024, drinkUntil: 2026 }, NOW, { width: W, height: H });
    const numbers = curve.path.replace(/[ML]/g, ' ').trim().split(/\s+/).map(Number);
    const xs = numbers.filter((_, i) => i % 2 === 0);
    const ys = numbers.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBe(0);
    expect(Math.max(...xs)).toBe(W);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(6);
    expect(Math.max(...ys)).toBeLessThanOrEqual(H - 6);
  });
});
