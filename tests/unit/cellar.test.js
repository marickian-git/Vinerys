import { describe, expect, it } from 'vitest';
import { sortByUrgency, timeLeft, typeBreakdown, windowAxis } from '@/utils/cellar';

const NOW = new Date(2026, 9, 8);

describe('Pivniță', () => {
  it('numără sticlele pe tip, în ordinea fixă a tipurilor', () => {
    const wines = [
      { type: 'ROSE', quantity: 2 },
      { type: 'RED', quantity: 3 },
      { type: 'RED', quantity: 1 },
      { type: 'WHITE', quantity: 0 },
    ];
    expect(typeBreakdown(wines).map((t) => [t.id, t.bottles])).toEqual([['RED', 4], ['ROSE', 2]]);
  });

  it('sortează după urgență, vinurile fără fereastră la final', () => {
    const wines = [
      { id: 'none' },
      { id: 'later', drinkFrom: 2024, drinkUntil: 2031 },
      { id: 'past', drinkFrom: 2018, drinkUntil: 2021 },
      { id: 'soon', drinkFrom: 2024, drinkUntil: 2026 },
    ];
    expect(sortByUrgency(wines, NOW).map((w) => w.id)).toEqual(['past', 'soon', 'later', 'none']);
  });

  it('eticheta scurtă pentru timpul rămas', () => {
    expect(timeLeft({ drinkFrom: 2024, drinkUntil: 2026 }, NOW).label).toBe('3 luni');
    expect(timeLeft({ drinkFrom: 2024, drinkUntil: 2027 }, NOW).label).toBe('1 an');
    expect(timeLeft({ drinkFrom: 2024, drinkUntil: 2030 }, NOW).label).toBe('4 ani');
    expect(timeLeft({ drinkFrom: 2018, drinkUntil: 2021 }, NOW)).toMatchObject({ label: 'Trecut', tone: 'urgent' });
    expect(timeLeft({ drinkFrom: 2028, drinkUntil: 2034 }, NOW).label).toBe('din 2028');
    expect(timeLeft({}, NOW).label).toBe('—');
  });

  it('axa ferestrelor cuprinde toate vinurile și „azi”', () => {
    const axis = windowAxis([{ drinkFrom: 2019, drinkUntil: 2021 }, { drinkFrom: 2024, drinkUntil: 2034 }], NOW);
    expect(axis.from).toBe(2019);
    expect(axis.to).toBe(2034);
    expect(axis.today).toBeGreaterThan(0.4);
    const bar = axis.bar({ drinkFrom: 2019, drinkUntil: 2021 });
    expect(bar.start).toBe(0);
    expect(bar.end).toBeCloseTo(3 / 16);
    expect(axis.bar({})).toBeNull();
  });
});
