// Harta pivniței (4.1): rafturi ca grile; fiecare locaș ține un vin. Funcții pure, fără bază de date.
import { foldKey } from './normalize';

export const RACK_MAX = 30;

export interface SlotPosition {
  row: number;
  col: number;
}

export interface GridCell<S> extends SlotPosition {
  label: string;
  slot: S | null;
}

/** Eticheta unui locaș: rândul ca literă, coloana ca număr (A1, B3, …, AA1 după Z). */
export function slotLabel(row: number, col: number): string {
  let letters = '';
  for (let n = row + 1; n > 0; n = Math.floor((n - 1) / 26)) letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  return `${letters}${col + 1}`;
}

/** Dimensiunile valide ale unui raft (1…30 × 1…30) și un nume necomplet. */
export function validateRack({ name, rows, columns }: { name?: unknown; rows?: unknown; columns?: unknown }):
  { error: 'rackName' | 'rackSize'; data?: undefined } | { data: { name: string; rows: number; columns: number }; error?: undefined } {
  const clean = name?.toString().replace(/\s+/g, ' ').trim().slice(0, 50) ?? '';
  const r = Number.parseInt(String(rows), 10);
  const c = Number.parseInt(String(columns), 10);
  if (!clean) return { error: 'rackName' };
  if (!(r >= 1 && r <= RACK_MAX && c >= 1 && c <= RACK_MAX)) return { error: 'rackSize' };
  return { data: { name: clean, rows: r, columns: c } };
}

/** Grila raftului: rows × columns, fiecare celulă { row, col, label, slot | null }. */
export function rackGrid<S extends SlotPosition>(rack: { rows: number; columns: number }, slots: S[] = []): GridCell<S>[][] {
  const byPosition = new Map(slots.map((slot) => [`${slot.row}:${slot.col}`, slot]));
  return Array.from({ length: rack.rows }, (_, row) => Array.from({ length: rack.columns }, (__, col) => ({
    row, col, label: slotLabel(row, col), slot: byPosition.get(`${row}:${col}`) ?? null,
  })));
}

/** Un raft se poate micșora doar dacă locașurile ocupate rămân în interiorul lui. */
export function canResize(slots: SlotPosition[], rows: number, columns: number): boolean {
  return slots.every((slot) => slot.row < rows && slot.col < columns);
}

/** „Unde e sticla X?”: vinurile ale căror nume, producător sau an conțin textul căutat (fără diacritice). */
export function matchesQuery(wine: { name?: string | null; producer?: string | null; vintage?: number | null }, query: string): boolean {
  const words = foldKey(query).split(/\s+/).filter(Boolean);
  if (!words.length) return false;
  const haystack = foldKey([wine.name, wine.producer, wine.vintage].filter(Boolean).join(' '));
  return words.every((word) => haystack.includes(word));
}

/** Locațiile unui vin, pentru pagina vinului: „Raft A · B3, B4”. */
export function locationSummary(slots: (SlotPosition & { rack: { name: string } })[]): { rack: string; labels: string[] }[] {
  const byRack = new Map<string, SlotPosition[]>();
  for (const slot of slots) {
    const list = byRack.get(slot.rack.name) ?? [];
    list.push({ row: slot.row, col: slot.col });
    byRack.set(slot.rack.name, list);
  }
  return [...byRack].map(([rack, cells]) => ({
    rack,
    labels: cells.sort((a, b) => a.row - b.row || a.col - b.col).map((cell) => slotLabel(cell.row, cell.col)),
  }));
}

/**
 * Sticlele așezate pe hartă nu pot depăși sticlele vinului: după un consum, scoatem surplusul din locașurile
 * puse cel mai recent. Întoarce [{ id, bottles }] (bottles 0 = locașul se golește).
 */
export function trimSlots(slots: { id: string; bottles: number; createdAt: Date | string }[], remaining: number): { id: string; bottles: number }[] {
  let surplus = slots.reduce((sum, slot) => sum + slot.bottles, 0) - Math.max(0, remaining);
  const changes: { id: string; bottles: number }[] = [];
  const newestFirst = [...slots].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || String(b.id).localeCompare(String(a.id)));
  for (const slot of newestFirst) {
    if (surplus <= 0) break;
    const taken = Math.min(slot.bottles, surplus);
    changes.push({ id: slot.id, bottles: slot.bottles - taken });
    surplus -= taken;
  }
  return changes;
}
