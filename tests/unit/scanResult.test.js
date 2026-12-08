import { describe, expect, it } from 'vitest';
import { WineInputSchema } from '@/schemas/wine';
import { scanDetails, scanSummary, scanToFormParams, scanToWine } from '@/utils/scanResult';

const scanned = {
  name: 'Fetească Neagră', producer: 'Ceptura', vintage: 2022, type: 'RED', color: null, country: 'România', region: 'Dealu Mare',
  subregion: null, alcoholPercentage: 14, grapeVarieties: ['Fetească Neagră'], servingTemperature: '16–18°C', agingPotential: null,
  tastingNotes: 'INFERRED: fructe negre', foodPairing: ['Miel', ''], aromaProfile: ['fructe negre', 'piper', 'vanilie'],
  estimatedValue: null, drinkFrom: 2024, drinkUntil: 2029, quantity: '1', status: 'IN_CELLAR', isFavorite: false,
  confidence: { identity: 0.86, drinkWindow: 0.7, overall: 0.78 }, evidence: {}, unknown: ['subregion'],
};

describe('scanToWine', () => {
  it('produce date valide pentru schema vinului (fără null-uri)', () => {
    const wine = scanToWine(scanned, { quantity: 3, cellarLocation: ' Lada ' });
    const parsed = WineInputSchema.safeParse(wine);
    expect(parsed.success).toBe(true);
    expect(wine).toMatchObject({ name: 'Fetească Neagră', quantity: 3, cellarLocation: 'Lada', vintage: 2022, drinkFrom: 2024, drinkUntil: 2029, foodPairing: ['Miel'] });
    expect(wine).not.toHaveProperty('subregion');
    expect(wine).not.toHaveProperty('estimatedValue');
    expect(wine).not.toHaveProperty('color');
  });

  it('ignoră valorile imposibile: tip necunoscut, an din viitor, fereastră inversată', () => {
    const wine = scanToWine({ name: 'X', type: 'BLUE', vintage: 2999, drinkFrom: 2030, drinkUntil: 2025, alcoholPercentage: 'abc' });
    expect(wine.type).toBe('RED');
    expect(wine).not.toHaveProperty('vintage');
    expect(wine.drinkUntil).toBe(2025);
    expect(wine).not.toHaveProperty('drinkFrom');
    expect(wine).not.toHaveProperty('alcoholPercentage');
  });

  it('fără nume nu trece de validare (atunci se deschide formularul)', () => {
    expect(WineInputSchema.safeParse(scanToWine({ producer: 'Ceptura' })).success).toBe(false);
  });
});

describe('scanToFormParams', () => {
  it('trimite doar valorile cunoscute; listele devin text', () => {
    const params = scanToFormParams(scanned);
    expect(params.get('name')).toBe('Fetească Neagră');
    expect(params.get('grapeVarieties')).toBe('Fetească Neagră');
    expect(params.get('fromScan')).toBe('1');
    expect(params.has('subregion')).toBe(false);
    expect(params.has('confidence')).toBe(false);
  });
});

describe('scanSummary', () => {
  it('titlu, subtitlu, plăci și acordul agenților', () => {
    const summary = scanSummary({ data: scanned, providers: ['gemini', 'claude', 'openai'], providerErrors: [] });
    expect(summary.title).toBe('Fetească Neagră · Ceptura');
    expect(summary.subtitle).toBe('Roșu · 2022 · Dealu Mare, România');
    expect(summary.facts).toMatchObject([
      { label: 'Fereastră', value: '2024–2029' },
      { label: 'Servire', value: '16–18°C' },
      { label: 'Arome', value: 'fructe negre, piper' },
    ]);
    expect(summary.agreement).toBe('3 din 3 agenți AI sunt de acord');
    expect(summary.confidence).toBe(0.86);
  });

  it('un singur agent, un agent picat sau rezultat din cache', () => {
    expect(scanSummary({ data: scanned, providers: ['gemini'], providerErrors: [] }).agreement).toBe('Citită de agentul AI');
    expect(scanSummary({ data: scanned, providers: ['gemini'], providerErrors: [{}] }).agreement).toBe('Citită de 1 agent AI din 2');
    expect(scanSummary({ data: scanned, cached: true }).agreement).toBe('Recunoscută dintr-o scanare anterioară');
  });
});

describe('scanDetails', () => {
  it('listează doar ce a găsit AI-ul, în ordinea de citire', () => {
    const details = scanDetails(scanned);
    expect(details.map((d) => d.label)).toEqual([
      'Producător', 'Tip', 'An recoltă', 'Regiune', 'Țară', 'Soiuri', 'Alcool', 'Fereastra de consum', 'Servire', 'Arome', 'Merge cu', 'Note de degustare',
    ]);
    expect(details.find((d) => d.label === 'Arome').value).toBe('fructe negre, piper, vanilie');
    expect(details.find((d) => d.label === 'Note de degustare').value).toBe('fructe negre');
    expect(details.find((d) => d.label === 'Alcool').value).toBe('14%');
  });

  it('fără alte date, rămâne doar tipul (implicit roșu)', () => {
    expect(scanDetails({ name: 'X', type: 'RED' })).toMatchObject([{ id: 'type', label: 'Tip', value: 'Roșu' }]);
  });
});
