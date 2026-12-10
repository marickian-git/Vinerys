// Loturile de cumpărare (DATA-002, #30, D14): aplicarea în baza de date. Logica e în utils/lots.js.
import prisma from '../utils/db';
import { reconcileLots } from '../utils/lots';

/**
 * Aduce loturile vinului la Wine.quantity și la câmpurile de cumpărare de pe fișă. Se cheamă după orice scriere
 * care schimbă sticlele (adăugare, editare, consum, import), în aceeași tranzacție când există una.
 */
// db: clientul Prisma sau o tranzacție interactivă (`tx`)
export async function syncWineLots(wineId: string, db: Pick<typeof prisma, 'wine' | 'wineLot'> = prisma): Promise<void> {
  const [wine, lots] = await Promise.all([
    db.wine.findUnique({ where: { id: wineId }, select: { id: true, userId: true, quantity: true, purchaseDate: true, purchasePrice: true, currency: true, cellarLocation: true } }),
    db.wineLot.findMany({ where: { wineId } }),
  ]);
  if (!wine) return;
  const { create, updates } = reconcileLots(lots, wine);
  if (create) await db.wineLot.create({ data: { ...create, wineId, userId: wine.userId } });
  for (const { id, data } of updates) await db.wineLot.update({ where: { id }, data });
}

/** Un lot nou (recumpărare): sticlele intră în pivniță cu prețul, data și locul lor. */
export async function addWineLot(
  db: Pick<typeof prisma, 'wineLot'>,
  { wineId, userId, quantity, purchasePrice = null, purchaseDate = new Date(), currency, source = null, cellarLocation = null }: {
    wineId: string;
    userId: string;
    quantity: number;
    purchasePrice?: number | null;
    purchaseDate?: Date | null;
    currency: string;
    source?: string | null;
    cellarLocation?: string | null;
  },
) {
  return db.wineLot.create({
    data: { wineId, userId, quantity, initialQuantity: quantity, purchasePrice, purchaseDate, currency, source, cellarLocation },
  });
}

/** Loturile unui vin, cel mai nou primul (pentru pagina vinului). */
export async function lotsForWine(userId: string, wineId: string) {
  return prisma.wineLot.findMany({ where: { wineId, userId }, orderBy: [{ purchaseDate: 'desc' }, { createdAt: 'desc' }] });
}
