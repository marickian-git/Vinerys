import { describe, expect, it } from 'vitest';
import { matchCellarWine, normalizeReceipt, receiptPrompt } from '@/utils/receipt';
import { generateWithAgents } from '@/utils/aiProviders';

describe('scanarea bonului / raftului (4.7)', () => {
  it('prompt-ul cere doar vinurile, prețul pe sticlă și limba utilizatorului', () => {
    const prompt = receiptPrompt('en', 2026);
    expect(prompt).toContain('PER BOTTLE');
    expect(prompt).toContain('between 1900 and 2026');
    expect(prompt).toContain('in English');
  });

  it('normalizează: ignoră liniile fără nume, limitează cantitățile, verifică anul, tipul, moneda și data', () => {
    const receipt = normalizeReceipt({
      kind: 'receipt', store: '  Crama  Oprișor ', date: '2026-11-30', currency: 'ron',
      items: [
        { name: 'Fetească Neagră', producer: 'Oprișor', vintage: '2021', type: 'RED', quantity: '6', unitPrice: '79.9' },
        { name: 'X' },
        { name: 'Sauvignon Blanc', vintage: 2099, type: 'VERDE', quantity: 0, unitPrice: -3 },
        { name: 'Rosé de Purcari', quantity: 500 },
      ],
    }, { year: 2026 });
    expect(receipt).toEqual({
      kind: 'receipt', store: 'Crama Oprișor', date: '2026-11-30', currency: 'RON',
      items: [
        { name: 'Fetească Neagră', producer: 'Oprișor', vintage: 2021, type: 'RED', quantity: 6, unitPrice: 79.9 },
        { name: 'Sauvignon Blanc', producer: null, vintage: null, type: 'RED', quantity: 1, unitPrice: null },
        { name: 'Rosé de Purcari', producer: null, vintage: null, type: 'RED', quantity: 120, unitPrice: null },
      ],
    });
  });

  it('fără vinuri → eroare NO_WINES; data sau moneda invalide → null', () => {
    expect(() => normalizeReceipt({ kind: 'none', items: [] })).toThrow(expect.objectContaining({ providerStatus: 'NO_WINES' }));
    const shelf = normalizeReceipt({ kind: 'shelf', date: '30.11.2026', currency: 'LEI', items: [{ name: 'Merlot', quantity: 2 }] });
    expect(shelf).toMatchObject({ kind: 'shelf', date: null, currency: null });
  });

  it('potrivirea cu pivnița: fără diacritice, nume conținut, anul trebuie să se potrivească', () => {
    const wines = [
      { id: 'a', name: 'Fetească Neagră Oprișor', vintage: 2020 },
      { id: 'b', name: 'Feteasca Neagra Oprisor', vintage: 2021 },
      { id: 'c', name: 'Merlot', vintage: null },
    ];
    expect(matchCellarWine({ name: 'Feteasca Neagra', vintage: 2021 }, wines)).toEqual({ id: 'b', name: 'Feteasca Neagra Oprisor', vintage: 2021 });
    expect(matchCellarWine({ name: 'Fetească Neagră', vintage: 2019 }, wines)).toBeNull();
    expect(matchCellarWine({ name: 'Merlot', vintage: 2018 }, wines)).toEqual({ id: 'c', name: 'Merlot', vintage: null });
    expect(matchCellarWine({ name: 'Riesling' }, wines)).toBeNull();
  });

  it('factura PDF: doar agenții Gemini sau Claude; fără ei, eroare clară (fără apel în rețea)', async () => {
    const groq = { provider: 'groq', apiKey: 'k', model: 'm', enabled: true };
    await expect(generateWithAgents([groq], 'prompt', (x) => x, { image: { base64: 'JVBERi0x', mimeType: 'application/pdf' } }))
      .rejects.toMatchObject({ providerStatus: 'PDF_UNSUPPORTED' });
  });
});
