// DATA-002 (#30): loturile de cumpărare ale unui vin (D14). Wine.quantity rămâne totalul sticlelor din pivniță,
// iar loturile spun de unde, când și cu cât au fost cumpărate. Funcții pure; aplicarea e în server/lots.js.

const purchasedAt = (lot) => new Date(lot.purchaseDate ?? lot.createdAt ?? 0).getTime();

/** Loturile în ordinea cumpărării (cel mai vechi primul); consumul scade din cel mai vechi (FIFO). */
export function sortLots(lots) {
  return [...lots].sort((a, b) => purchasedAt(a) - purchasedAt(b) || String(a.id).localeCompare(String(b.id)));
}

/** Câmpurile de cumpărare de pe fișa vinului, copiate pe lot. */
export function lotFieldsFromWine(wine) {
  return {
    purchaseDate: wine.purchaseDate ?? null,
    purchasePrice: wine.purchasePrice ?? null,
    currency: wine.currency ?? 'EUR',
    cellarLocation: wine.cellarLocation ?? null,
  };
}

/**
 * Schimbările care aduc loturile la cantitatea vinului: { create, updates }.
 * - Mai multe sticle decât în loturi: diferența intră în cel mai nou lot (corecție) sau într-un lot nou, dacă nu există.
 * - Mai puține: se scad din cele mai vechi loturi (FIFO).
 * - Un singur lot: urmează câmpurile de cumpărare de pe fișă (formularul vinului le editează direct).
 */
export function reconcileLots(lots, wine) {
  const target = Math.max(0, wine.quantity ?? 0);
  const sorted = sortLots(lots);
  const current = sorted.reduce((sum, lot) => sum + lot.quantity, 0);
  const updates = new Map();
  const change = (lot, data) => updates.set(lot.id, { ...updates.get(lot.id), ...data });
  let create = null;

  if (!sorted.length) {
    if (target > 0 || wine.purchasePrice != null || wine.purchaseDate) {
      create = { quantity: target, initialQuantity: target, ...lotFieldsFromWine(wine) };
    }
  } else if (target > current) {
    const newest = sorted.at(-1);
    change(newest, { quantity: newest.quantity + target - current, initialQuantity: newest.initialQuantity + target - current });
  } else if (target < current) {
    let toRemove = current - target;
    for (const lot of sorted) {
      if (!toRemove) break;
      const taken = Math.min(lot.quantity, toRemove);
      if (taken) change(lot, { quantity: lot.quantity - taken });
      toRemove -= taken;
    }
  }

  if (sorted.length === 1) {
    const [lot] = sorted;
    const fields = lotFieldsFromWine(wine);
    const differs = Object.entries(fields).some(([key, value]) => String(lot[key] ?? '') !== String(value ?? ''));
    if (differs) change(lot, fields);
  }

  return { create, updates: [...updates].map(([id, data]) => ({ id, data })) };
}

/**
 * Prețul mediu pe sticlă al sticlelor rămase, ponderat pe loturi, în moneda țintă (convert(amount, from) → număr sau null).
 * null dacă niciun lot rămas nu are preț; loturile fără preț nu intră în medie.
 */
export function averageLotPrice(lots, convert = (amount) => amount) {
  let bottles = 0;
  let total = 0;
  for (const lot of lots) {
    if (lot.quantity <= 0 || lot.purchasePrice == null) continue;
    const price = convert(lot.purchasePrice, lot.currency);
    if (price == null) continue;
    bottles += lot.quantity;
    total += price * lot.quantity;
  }
  return bottles ? total / bottles : null;
}
