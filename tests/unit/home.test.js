import { describe, expect, it } from 'vitest';
import { buildHome, greeting } from '@/utils/home';
import { byUrgency, urgencyOf } from '@/utils/urgency';
import { wineColorKey } from '@/utils/wineColor';

const NOW = new Date(2026, 9, 8, 20, 0); // 8 octombrie 2026, seara

const wine = (over = {}) => ({
  id: over.id ?? Math.random().toString(36).slice(2),
  name: 'Vin',
  type: 'RED',
  status: 'IN_CELLAR',
  quantity: 1,
  ...over,
});

describe('scorul de urgență (HOME-001)', () => {
  it('ordonează fazele: trecut > iese anul ăsta > la vârf > intră curând > tânăr', () => {
    const phases = ['past', 'closing', 'peak', 'opening', 'young'];
    const wines = [
      wine({ id: 'young', drinkFrom: 2030, drinkUntil: 2040 }),
      wine({ id: 'opening', drinkFrom: 2027, drinkUntil: 2032 }),
      wine({ id: 'peak', drinkFrom: 2024, drinkUntil: 2030 }),
      wine({ id: 'closing', drinkFrom: 2023, drinkUntil: 2026 }),
      wine({ id: 'past', drinkFrom: 2018, drinkUntil: 2021 }),
    ];
    const ranked = byUrgency(wines, NOW);
    expect(ranked.map((entry) => entry.wine.id)).toEqual(phases);
    expect(ranked.map((entry) => entry.urgency.phase)).toEqual(phases);
  });

  it('în fereastră, mai puțin timp rămas = mai urgent', () => {
    const a = urgencyOf(wine({ drinkFrom: 2024, drinkUntil: 2027 }), NOW);
    const b = urgencyOf(wine({ drinkFrom: 2024, drinkUntil: 2031 }), NOW);
    expect(a.score).toBeGreaterThan(b.score);
    expect(a.label).toBe('~15 luni rămase');
    expect(b.label).toBe('La vârf până în 2031');
  });

  it('mai multe sticle din același vin cresc urgența', () => {
    const one = urgencyOf(wine({ drinkFrom: 2024, drinkUntil: 2029, quantity: 1 }), NOW);
    const six = urgencyOf(wine({ drinkFrom: 2024, drinkUntil: 2029, quantity: 6 }), NOW);
    expect(six.score).toBeGreaterThan(one.score);
  });

  it('etichete și progres', () => {
    expect(urgencyOf(wine({ drinkFrom: 2019, drinkUntil: 2021 }), NOW)).toMatchObject({ label: 'Trecut din 2021', progress: 1, tone: 'urgent' });
    expect(urgencyOf(wine({ drinkFrom: 2024, drinkUntil: 2026 }), NOW)).toMatchObject({ label: 'Până în decembrie', monthsLeft: 3 });
    expect(urgencyOf(wine({ drinkFrom: 2027, drinkUntil: 2030 }), NOW).label).toBe('Intră la vârf în 2027');
    expect(urgencyOf(wine({}), NOW)).toMatchObject({ phase: 'unknown', score: 0, progress: null });
    const progress = urgencyOf(wine({ drinkFrom: 2024, drinkUntil: 2026 }), NOW).progress;
    expect(progress).toBeGreaterThan(0.9);
    expect(progress).toBeLessThan(1);
  });

  it('fereastra fără început folosește doar sfârșitul', () => {
    expect(urgencyOf(wine({ drinkUntil: 2027 }), NOW).phase).toBe('opening');
    expect(urgencyOf(wine({ drinkUntil: 2026 }), NOW).phase).toBe('closing');
  });
});

describe('culoarea vinului', () => {
  it('se derivă din tip și vârstă', () => {
    expect(wineColorKey({ type: 'RED', vintage: 2022 }, 2026)).toBe('ruby');
    expect(wineColorKey({ type: 'RED', vintage: 2012 }, 2026)).toBe('garnet');
    expect(wineColorKey({ type: 'WHITE', vintage: 2024 }, 2026)).toBe('straw');
    expect(wineColorKey({ type: 'WHITE', vintage: 2015 }, 2026)).toBe('gold');
    expect(wineColorKey({ type: 'ROSE' }, 2026)).toBe('rose');
    expect(wineColorKey({ type: 'WHITE', color: 'ORANGE' }, 2026)).toBe('amber');
    expect(wineColorKey({ type: 'SPARKLING' }, 2026)).toBe('sparkling');
  });
});

describe('ecranul Acasă', () => {
  const wines = [
    wine({ id: 'old', name: 'Gran Cuvée', vintage: 2019, type: 'SPARKLING', drinkFrom: 2019, drinkUntil: 2021, cellarLocation: 'Frigider ', country: 'Italia', estimatedValue: 20 }),
    wine({ id: 'rose', name: 'Byzantium', vintage: 2023, type: 'ROSE', drinkFrom: 2024, drinkUntil: 2026, cellarLocation: 'frigider', country: 'România', quantity: 2, estimatedValue: 10 }),
    wine({ id: 'red', name: 'Cannonau', vintage: 2016, drinkFrom: 2020, drinkUntil: 2030, cellarLocation: 'Lada', country: 'Romania', foodPairing: ['Miel', 'Paste', 'Brânză'], servingTemperature: '16–18°C' }),
    wine({ id: 'gone', status: 'CONSUMED', quantity: 0, drinkFrom: 2019, drinkUntil: 2020 }),
    wine({ id: 'empty', quantity: 0, drinkFrom: 2019, drinkUntil: 2020 }),
  ];
  const home = buildHome(wines, NOW);

  it('recomandă cel mai urgent vin din pivniță', () => {
    expect(home.suggestions.map((s) => s.id)).toEqual(['old', 'rose', 'red']);
    expect(home.suggestions[2]).toMatchObject({ title: 'Cannonau 2016', pairings: ['Miel', 'Paste'], temperature: '16–18°C' });
  });

  it('„De băut curând” exclude recomandarea și vinurile cu timp', () => {
    expect(home.soon.map((s) => s.id)).toEqual(['rose']);
    expect(home.soonCount).toBe(2);
  });

  it('cifrele numără doar sticlele din pivniță', () => {
    expect(home.kpis).toEqual({ bottles: 4, wines: 3, soonBottles: 3, soonUntil: 2027, value: 40, countries: 2 });
  });

  it('zonele unesc variantele scrise diferit', () => {
    expect(home.zones).toEqual([
      { label: 'Frigider', bottles: 3 },
      { label: 'Lada', bottles: 1 },
    ]);
  });

  it('portretul are o bară pe sticlă, cele care pot aștepta mai mult la final', () => {
    expect(home.strip).toHaveLength(4);
    expect(home.strip.at(-1).height).toBeGreaterThan(home.strip[0].height);
    expect(home.stripUntil).toBe(2030);
  });

  it('pivniță goală', () => {
    const empty = buildHome([], NOW);
    expect(empty.suggestions).toEqual([]);
    expect(empty.kpis.value).toBeNull();
    expect(empty.strip).toEqual([]);
  });
});

describe('salutul', () => {
  it('folosește ora României', () => {
    expect(greeting(new Date('2026-10-08T17:00:00Z'))).toMatchObject({ kicker: 'Joi seara', title: 'Ce bem diseară?', moment: 'evening', evening: true });
    expect(greeting(new Date('2026-10-08T07:00:00Z'))).toMatchObject({ kicker: 'Joi dimineața', title: 'Ce bem azi?', moment: 'morning', evening: false });
    // Piesele pentru salutul tradus (I18N)
    expect(greeting(new Date('2026-10-08T17:00:00Z'), 'Europe/Bucharest', 'en').weekday).toBe('Thursday');
  });
});
