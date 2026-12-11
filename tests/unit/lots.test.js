import { describe, expect, it } from 'vitest';
import { averageLotPrice, reconcileLots, restockWinePrice, sortLots } from '@/utils/lots';
import { convert } from '@/utils/currency';

const date = (s) => new Date(`${s}T00:00:00Z`);
const lot = (id, quantity, purchaseDate, over = {}) => ({
  id, quantity, initialQuantity: quantity, purchaseDate: date(purchaseDate), purchasePrice: 50, currency: 'RON', cellarLocation: 'Raft A', ...over,
});
const wine = (quantity, over = {}) => ({ quantity, purchaseDate: date('2024-01-01'), purchasePrice: 50, currency: 'RON', cellarLocation: 'Raft A', ...over });

describe('loturile de cumpărare (#30)', () => {
  it('cel mai vechi lot primul', () => {
    expect(sortLots([lot('b', 1, '2025-03-01'), lot('a', 1, '2023-05-01')]).map((l) => l.id)).toEqual(['a', 'b']);
  });

  it('vin nou fără loturi → un lot cu câmpurile de pe fișă', () => {
    expect(reconcileLots([], wine(6))).toEqual({
      create: { quantity: 6, initialQuantity: 6, purchaseDate: date('2024-01-01'), purchasePrice: 50, currency: 'RON', cellarLocation: 'Raft A' },
      updates: [],
    });
  });

  it('vin consumat, fără preț sau dată → niciun lot gol', () => {
    expect(reconcileLots([], { quantity: 0, currency: 'EUR' })).toEqual({ create: null, updates: [] });
  });

  it('consumul scade din cel mai vechi lot (FIFO), peste mai multe loturi', () => {
    const lots = [lot('nou', 3, '2025-01-01'), lot('vechi', 2, '2022-01-01'), lot('mijloc', 2, '2023-01-01')];
    expect(reconcileLots(lots, wine(4)).updates).toEqual([
      { id: 'vechi', data: { quantity: 0 } },
      { id: 'mijloc', data: { quantity: 1 } },
    ]);
  });

  it('mai multe sticle decât în loturi → corecție pe cel mai nou lot', () => {
    const lots = [lot('vechi', 2, '2022-01-01'), lot('nou', 1, '2025-01-01')];
    expect(reconcileLots(lots, wine(5)).updates).toEqual([{ id: 'nou', data: { quantity: 3, initialQuantity: 3 } }]);
  });

  it('un singur lot urmează prețul, data și zona editate pe fișă', () => {
    const { updates } = reconcileLots([lot('unic', 3, '2024-01-01')], wine(3, { purchasePrice: 65, cellarLocation: 'Raft B' }));
    expect(updates).toEqual([{ id: 'unic', data: { purchaseDate: date('2024-01-01'), purchasePrice: 65, currency: 'RON', cellarLocation: 'Raft B' } }]);
  });

  it('nimic de schimbat → nicio operație', () => {
    expect(reconcileLots([lot('unic', 3, '2024-01-01')], wine(3))).toEqual({ create: null, updates: [] });
    const many = [lot('a', 1, '2022-01-01', { purchasePrice: 40 }), lot('b', 2, '2024-01-01')];
    expect(reconcileLots(many, wine(3, { purchasePrice: 99 }))).toEqual({ create: null, updates: [] });
  });

  it('prețul mediu al sticlelor rămase, ponderat pe loturi; loturile terminate sau fără preț nu contează', () => {
    const lots = [
      { quantity: 2, purchasePrice: 40, currency: 'RON' },
      { quantity: 1, purchasePrice: 70, currency: 'RON' },
      { quantity: 0, purchasePrice: 999, currency: 'RON' },
      { quantity: 3, purchasePrice: null, currency: 'RON' },
    ];
    expect(averageLotPrice(lots)).toBe(50);
    expect(averageLotPrice([{ quantity: 2, purchasePrice: 10, currency: 'EUR' }], (amount, from) => (from === 'EUR' ? amount * 5 : amount))).toBe(50);
    expect(averageLotPrice([{ quantity: 2, purchasePrice: null, currency: 'RON' }])).toBeNull();
  });
});

describe('prețul de pe fișă după o recumpărare din bon (4.7)', () => {
  const rates = { EUR: 1, RON: 5 };
  const toWine = (amount, from, to) => convert(amount, from, to, rates);

  it('aceeași monedă: prețul bonului', () => {
    expect(restockWinePrice(40, 'RON', 'RON', toWine)).toBe(40);
  });

  it('altă monedă: convertit în moneda vinului (nu schimbă moneda vinului)', () => {
    expect(restockWinePrice(20, 'EUR', 'RON', toWine)).toBe(100);
    expect(restockWinePrice(33, 'RON', 'EUR', toWine)).toBe(6.6);
  });

  it('fără preț sau fără curs: prețul de pe fișă rămâne neschimbat (null)', () => {
    expect(restockWinePrice(null, 'EUR', 'RON', toWine)).toBeNull();
    expect(restockWinePrice(20, 'USD', 'RON', toWine)).toBeNull();
  });
});
