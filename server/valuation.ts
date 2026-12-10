// CELLAR-008: raportul de valoare al pivniței, în moneda utilizatorului
import prisma from '../utils/db';
import { DEFAULT_CURRENCY, convert } from '../utils/currency';
import { portfolio } from '../utils/valuation';
import { averageLotPrice } from '../utils/lots';
import { getRates } from './fx';

export async function valueReportFor(userId: string) {
  const [user, wines] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { currency: true, name: true, cellarName: true } }),
    prisma.wine.findMany({
      where: { userId, status: 'IN_CELLAR', quantity: { gt: 0 } },
      select: { id: true, name: true, producer: true, vintage: true, type: true, quantity: true, status: true, purchasePrice: true, estimatedValue: true, currency: true, purchaseDate: true, cellarLocation: true, bottleSize: true,
        lots: { where: { quantity: { gt: 0 } }, select: { quantity: true, purchasePrice: true, currency: true } } },
      orderBy: { name: 'asc' },
    }),
  ]);
  const currency = user?.currency ?? DEFAULT_CURRENCY;
  const foreign = (c: string | null) => c !== currency;
  const rates = wines.some((w) => foreign(w.currency) || w.lots.some((lot) => foreign(lot.currency))) ? await getRates() : null;
  // Costul sticlelor rămase: media prețurilor din loturi (#30), ponderată cu sticlele; fără loturi cu preț, prețul de pe fișă
  const converted = wines.map(({ lots, ...w }) => ({
    ...w,
    originalCurrency: w.currency,
    purchasePrice: averageLotPrice(lots, (amount, from) => convert(amount, from, currency, rates)) ?? convert(w.purchasePrice, w.currency, currency, rates),
    estimatedValue: convert(w.estimatedValue, w.currency, currency, rates),
    currency,
  }));
  return { currency, owner: user?.cellarName || user?.name || 'Pivnița mea', generatedAt: new Date().toISOString(), ...portfolio(converted) };
}
