import { describe, expect, it } from 'vitest';
import { canResize, locationSummary, matchesQuery, rackGrid, slotLabel, trimSlots, validateRack } from '@/utils/cellarMap';

describe('harta pivniței (4.1)', () => {
  it('etichetele locașurilor: rândul literă, coloana număr', () => {
    expect([slotLabel(0, 0), slotLabel(1, 2), slotLabel(25, 0), slotLabel(26, 4)]).toEqual(['A1', 'B3', 'Z1', 'AA5']);
  });

  it('raftul: nume obligatoriu, 1…30 × 1…30', () => {
    expect(validateRack({ name: '  Raft  A ', rows: '4', columns: 6 })).toEqual({ data: { name: 'Raft A', rows: 4, columns: 6 } });
    expect(validateRack({ name: '', rows: 4, columns: 6 })).toEqual({ error: 'rackName' });
    expect(validateRack({ name: 'X', rows: 0, columns: 6 })).toEqual({ error: 'rackSize' });
    expect(validateRack({ name: 'X', rows: 4, columns: 31 })).toEqual({ error: 'rackSize' });
  });

  it('grila pune vinurile pe pozițiile lor', () => {
    const grid = rackGrid({ rows: 2, columns: 3 }, [{ row: 1, col: 2, wineId: 'w' }]);
    expect(grid).toHaveLength(2);
    expect(grid[1][2]).toMatchObject({ label: 'B3', slot: { wineId: 'w' } });
    expect(grid[0][0].slot).toBeNull();
  });

  it('micșorarea nu poate tăia locașuri ocupate', () => {
    const slots = [{ row: 2, col: 1 }];
    expect(canResize(slots, 3, 2)).toBe(true);
    expect(canResize(slots, 2, 5)).toBe(false);
  });

  it('„Unde e sticla X?”: toate cuvintele, fără diacritice, în nume, producător sau an', () => {
    const wine = { name: 'Fetească Neagră', producer: 'Oprișor', vintage: 2021 };
    expect(matchesQuery(wine, 'feteasca oprisor')).toBe(true);
    expect(matchesQuery(wine, '2021')).toBe(true);
    expect(matchesQuery(wine, 'merlot')).toBe(false);
    expect(matchesQuery(wine, '  ')).toBe(false);
  });

  it('rezumatul locațiilor pe raft, sortat', () => {
    const slots = [{ row: 1, col: 3, rack: { name: 'Raft A' } }, { row: 1, col: 2, rack: { name: 'Raft A' } }, { row: 0, col: 0, rack: { name: 'Frigider' } }];
    expect(locationSummary(slots)).toEqual([{ rack: 'Raft A', labels: ['B3', 'B4'] }, { rack: 'Frigider', labels: ['A1'] }]);
  });

  it('după consum, surplusul de pe hartă iese din locașurile puse cel mai recent', () => {
    const slots = [
      { id: 'vechi', bottles: 4, createdAt: '2026-01-01' },
      { id: 'nou', bottles: 2, createdAt: '2026-06-01' },
    ];
    expect(trimSlots(slots, 6)).toEqual([]);
    expect(trimSlots(slots, 5)).toEqual([{ id: 'nou', bottles: 1 }]);
    expect(trimSlots(slots, 3)).toEqual([{ id: 'nou', bottles: 0 }, { id: 'vechi', bottles: 3 }]);
    expect(trimSlots(slots, 0)).toEqual([{ id: 'nou', bottles: 0 }, { id: 'vechi', bottles: 0 }]);
  });
});
