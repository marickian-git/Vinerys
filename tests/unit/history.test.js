import { describe, expect, it } from 'vitest';
import { describeLog, showActors } from '@/utils/history';

describe('istoricul vinului (1.2)', () => {
  it('adăugare, recumpărare cu proveniență, import', () => {
    expect(describeLog({ action: 'ADDED', details: { quantity: 6 } })).toEqual({ key: 'added', values: { count: 6 } });
    expect(describeLog({ action: 'ADDED', details: { restock: true, quantity: 3, source: 'Crama X' } })).toEqual({ key: 'restockFrom', values: { count: 3, source: 'Crama X' } });
    expect(describeLog({ action: 'ADDED', details: { restock: true, quantity: 2 } })).toMatchObject({ key: 'restock' });
    expect(describeLog({ action: 'ADDED', details: { quantity: 1, source: 'import:vivino' } })).toEqual({ key: 'imported', values: { count: 1 } });
  });

  it('modificări: favorit separat, câmpurile tehnice ascunse', () => {
    expect(describeLog({ action: 'UPDATED', details: { changes: { isFavorite: { from: false, to: true } } } })).toEqual({ key: 'favorited', values: {} });
    expect(describeLog({ action: 'UPDATED', details: { changes: { purchasePrice: {}, cellarLocation: {}, pairingKey: {} } } }))
      .toEqual({ key: 'updated', values: {}, fields: ['purchasePrice', 'cellarLocation'] });
    expect(describeLog({ action: 'UPDATED', details: { changes: { pairing: {} } } })).toBeNull();
  });

  it('consum, degustare, mutare pe hartă, restul acțiunilor', () => {
    expect(describeLog({ action: 'CONSUMED', details: { quantityConsumed: 1, remainingQuantity: 3 } })).toEqual({ key: 'consumed', values: { count: 1, left: 3 } });
    expect(describeLog({ action: 'TASTED', details: { rating: 4 } })).toEqual({ key: 'tastedRating', values: { rating: 4 } });
    expect(describeLog({ action: 'TASTED', details: {} })).toEqual({ key: 'tasted', values: {} });
    expect(describeLog({ action: 'MOVED', details: { rack: 'Raft A', slot: 'B2' } })).toEqual({ key: 'moved', values: { rack: 'Raft A', slot: 'B2' } });
    expect(describeLog({ action: 'SCAN_AI' })).toEqual({ key: 'scan_ai', values: {} });
  });

  it('autorul apare doar când sunt mai mulți oameni sau altcineva', () => {
    expect(showActors([{ userId: 'ana' }, { userId: 'ana', actorId: 'ana' }], 'ana')).toBe(false);
    expect(showActors([{ userId: 'ana' }, { userId: 'ana', actorId: 'ion' }], 'ana')).toBe(true);
    expect(showActors([{ userId: 'ana' }], 'ion')).toBe(true);
  });
});
