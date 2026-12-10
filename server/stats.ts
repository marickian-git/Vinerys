// Statistici, Acasă, Pivniță, Wrapped, badge-uri și planificator (1.1): interogările pe datele unei pivnițe.
// Primesc userId = proprietarul pivniței (scope-ul, D15); acțiunile din utils/actions.ts doar aleg pivnița și le cheamă.
import prisma from '../utils/db';
import { DEFAULT_CURRENCY, convert } from '../utils/currency';
import { buildWrapped } from '../utils/wrapped';
import { pendingFollowUps } from '../utils/followUp';
import { evaluateBadges, nextChallenge } from '../utils/badges';
import { buildPlan } from '../utils/planner';
import { countsBy, monthlySeries, nearMaturityWines, overdueWines } from '../utils/stats';
import { getRates } from './fx';
import { cellarValueFor, dashboardStats } from './wines';

const STATS_WINE_SELECT = {
  id: true, name: true, producer: true, country: true, type: true, rating: true,
  purchasePrice: true, estimatedValue: true, quantity: true, purchaseDate: true, vintage: true,
  agingPotential: true, drinkFrom: true, drinkUntil: true, status: true,
  labelImageUrl: true, bottleImageUrl: true,
};

// Pivniță (2.4): sumarul din antet și zonele pentru filtru, din sticlele aflate în pivniță
export async function cellarOverviewFor(userId: string) {
  const [wines, value] = await Promise.all([
    prisma.wine.findMany({
      where: { userId: userId, status: 'IN_CELLAR', quantity: { gt: 0 } },
      select: { type: true, quantity: true, country: true, cellarLocation: true },
    }),
    cellarValueFor(userId),
  ]);
  const zones = new Map();
  for (const wine of wines) {
    const label = wine.cellarLocation?.trim();
    if (label && !zones.has(label.toLowerCase())) zones.set(label.toLowerCase(), label);
  }
  return {
    wines,
    bottles: wines.reduce((sum, wine) => sum + wine.quantity, 0),
    // În moneda utilizatorului, convertită cu cursul BCE (CELLAR-008)
    value: value.total > 0 ? value.total : null,
    currency: value.currency,
    countries: new Set(wines.flatMap((wine) => (wine.country?.trim() ? [wine.country.trim().toLowerCase()] : []))).size,
    zones: [...zones.values()].sort((a, b) => a.localeCompare(b, 'ro')),
  };
}

// Acasă (2.4): sticlele din pivniță, pentru recomandare, „De băut curând”, cifre și zone (utils/home.js)
export async function homeWinesFor(userId: string) {
  const [wines, profile, value] = await Promise.all([
    prisma.wine.findMany({
      where: { userId: userId, status: 'IN_CELLAR', quantity: { gt: 0 } },
      select: {
        id: true, name: true, producer: true, vintage: true, type: true, color: true,
        country: true, region: true, cellarLocation: true, quantity: true, status: true,
        estimatedValue: true, drinkFrom: true, drinkUntil: true,
        foodPairing: true, servingTemperature: true,
      },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { cellarName: true } }),
    cellarValueFor(userId),
  ]);
  return { wines, cellarName: profile?.cellarName ?? null, value: value.total > 0 ? value.total : null, currency: value.currency };
}

async function priceStatsIn<W extends { purchasePrice: number | null; currency: string }>(wines: W[], currency: string) {
  const rates = wines.some((w) => w.currency !== currency) ? await getRates() : null;
  const priced = wines
    .flatMap((w) => {
      const converted = convert(w.purchasePrice, w.currency, currency, rates);
      return converted != null ? [{ ...w, converted }] : [];
    });
  const values = priced.map((w) => w.converted);
  const mostExpensive = [...priced].sort((a, b) => b.converted - a.converted)[0] ?? null;
  return {
    avg: values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0,
    max: values.length ? Math.max(...values) : 0,
    min: values.length ? Math.min(...values) : 0,
    mostExpensive: mostExpensive && { ...mostExpensive, purchasePrice: mostExpensive.converted },
    currency,
  };
}

export async function advancedStatsFor(userId: string) {
  const where = { userId: userId };
  const withPrice = { ...where, purchasePrice: { gt: 0 } };
  const now = new Date();
  const currentYear = now.getFullYear();
  const since = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const [topWines, countryRows, monthlyRows, pricedWines, owner, cellarWines] = await Promise.all([
    prisma.wine.findMany({
      where: { ...where, rating: { not: null } },
      orderBy: [{ rating: 'desc' }, { createdAt: 'asc' }],
      take: 5,
      select: STATS_WINE_SELECT,
    }),
    prisma.wine.groupBy({ by: ['country'], where: { ...where, country: { not: null } }, _count: { _all: true } }),
    // Achizițiile = loturile de cumpărare (D14): prima cumpărare a vinului și fiecare recumpărare
    prisma.$queryRaw<{ month: Date; count: number }[]>`
      SELECT date_trunc('month', "purchaseDate") AS month, COUNT(*)::int AS count
      FROM wine_lot
      WHERE "userId" = ${userId} AND "purchaseDate" >= ${since}
      GROUP BY 1`,
    // Prețurile pot fi în monede diferite: se convertesc în moneda utilizatorului (DATA-007)
    prisma.wine.findMany({ where: withPrice, select: { ...STATS_WINE_SELECT, currency: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { currency: true } }),
    // Doar vinurile din pivniță, cu câmpurile necesare ferestrei de consum
    prisma.wine.findMany({ where: { ...where, status: 'IN_CELLAR' }, select: STATS_WINE_SELECT }),
  ]);

  return {
    topWines,
    byCountry: countsBy(countryRows, 'country'),
    monthlyData: monthlySeries(monthlyRows, now),
    priceStats: await priceStatsIn(pricedWines, owner?.currency ?? DEFAULT_CURRENCY),
    nearMaturity: nearMaturityWines(cellarWines, currentYear),
    overdueWines: overdueWines(cellarWines, currentYear),
  };
}

const WRAPPED_WINE_SELECT = {
  id: true, name: true, producer: true, country: true, type: true, grapeVarieties: true,
  rating: true, isFavorite: true, purchasePrice: true, estimatedValue: true, currency: true,
};

export async function wrappedFor(userId: string, year: number | string = new Date().getFullYear()) {
  const target = Number.parseInt(String(year), 10) || new Date().getFullYear();
  const from = new Date(target, 0, 1);
  const to = new Date(target + 1, 0, 1);

  const [logs, consumedWithoutLog, cellar] = await Promise.all([
    prisma.wineLog.findMany({
      where: { userId: userId, action: 'CONSUMED', createdAt: { gte: from, lt: to } },
      select: { createdAt: true, details: true, wine: { select: WRAPPED_WINE_SELECT } },
    }),
    // Istoricul vechi (dinainte de wine_log): vinurile consumate au doar consumptionDate
    prisma.wine.findMany({
      where: { userId: userId, status: 'CONSUMED', consumptionDate: { gte: from, lt: to }, wineLogs: { none: { action: 'CONSUMED' } } },
      select: { ...WRAPPED_WINE_SELECT, consumptionDate: true },
    }),
    prisma.wine.findMany({ where: { userId: userId, status: 'IN_CELLAR' }, select: { quantity: true, estimatedValue: true } }),
  ]);

  // Prețurile în moneda utilizatorului (DATA-007)
  const stats = await dashboardStats(userId);
  const rates = await getRates();
  const inCurrency = <W extends { purchasePrice: number | null; estimatedValue: number | null; currency: string }>(wine: W | null) => wine && {
    ...wine,
    purchasePrice: convert(wine.purchasePrice, wine.currency, stats.currency, rates),
    estimatedValue: convert(wine.estimatedValue, wine.currency, stats.currency, rates),
  };
  const consumptions = [
    ...logs.map((log) => ({ at: log.createdAt, quantity: Number((log.details as any)?.quantityConsumed) || 1, wine: inCurrency(log.wine) })),
    ...consumedWithoutLog.map(({ consumptionDate, ...wine }) => ({ at: consumptionDate, quantity: 1, wine: inCurrency(wine) })),
  ];
  const wrapped = buildWrapped({ year: target, consumptions, cellar });
  return { ...wrapped, currency: stats.currency, collection: { bottles: stats.totalBottles, value: stats.totalValue } };
}

export async function followUpsFor(userId: string, { wineId, minAgeHours = 12 }: { wineId?: string; minAgeHours?: number } = {}) {
  const since = new Date(Date.now() - 7 * 86_400_000);
  const [logs, tastings] = await Promise.all([
    prisma.wineLog.findMany({
      where: { userId: userId, action: 'CONSUMED', createdAt: { gte: since }, wineId: wineId ?? { not: null } },
      select: { wineId: true, createdAt: true, wine: { select: { name: true } } },
    }),
    prisma.tasting.findMany({ where: { userId: userId, tastedAt: { gte: new Date(since.getTime() - 86_400_000) } }, select: { wineId: true, tastedAt: true } }),
  ]);
  return pendingFollowUps(
    logs.map((log) => ({ wineId: log.wineId, at: log.createdAt, wineName: log.wine?.name ?? '' })),
    tastings,
    { minAgeHours },
  );
}

export async function badgesFor(userId: string) {
  const [counts] = await prisma.$queryRaw<any[]>`
    SELECT
      (SELECT COUNT(DISTINCT country)::int FROM "Wine" WHERE "userId" = ${userId} AND country IS NOT NULL) AS countries,
      (SELECT COUNT(DISTINCT lower(g))::int FROM "Wine", unnest("grapeVarieties") AS g WHERE "userId" = ${userId}) AS varieties,
      (SELECT COUNT(*)::int FROM "tasting" WHERE "userId" = ${userId}) AS tastings,
      (SELECT COALESCE(SUM(quantity), 0)::int FROM "Wine" WHERE "userId" = ${userId} AND status = 'IN_CELLAR') AS "bottlesInCellar",
      (SELECT COUNT(DISTINCT lower(region))::int FROM "Wine" WHERE "userId" = ${userId} AND country IN ('România', 'Romania') AND region IS NOT NULL) AS "romanianRegions",
      (SELECT COUNT(*)::int FROM "wine_log" WHERE "userId" = ${userId} AND action = 'SCAN_AI') AS scans`;
  // Sticle consumate: din istoric + vinurile consumate înainte de wine_log (o sticlă fiecare)
  const [consumed] = await prisma.$queryRaw<any[]>`
    SELECT
      COALESCE((SELECT SUM(COALESCE(("details"->>'quantityConsumed')::int, 1)) FROM "wine_log" WHERE "userId" = ${userId} AND action = 'CONSUMED'), 0)::int AS logged,
      (SELECT COUNT(*)::int FROM "Wine" w WHERE w."userId" = ${userId} AND w.status = 'CONSUMED'
        AND NOT EXISTS (SELECT 1 FROM "wine_log" l WHERE l."wineId" = w.id AND l.action = 'CONSUMED')) AS legacy,
      COALESCE((SELECT SUM(COALESCE((l."details"->>'quantityConsumed')::int, 1)) FROM "wine_log" l JOIN "Wine" w ON w.id = l."wineId"
        WHERE l."userId" = ${userId} AND l.action = 'CONSUMED'
          AND w."drinkFrom" <= EXTRACT(YEAR FROM l."createdAt") AND w."drinkUntil" >= EXTRACT(YEAR FROM l."createdAt")), 0)::int AS "inWindow"`;
  const badges = evaluateBadges({ ...counts, bottlesConsumed: consumed.logged + consumed.legacy, openedInWindow: consumed.inWindow });
  return { badges, challenge: nextChallenge(badges) };
}

export async function consumptionPlanFor(userId: string, { horizon = 10 }: { horizon?: number | string } = {}) {
  const wines = await prisma.wine.findMany({
    where: { userId: userId, status: 'IN_CELLAR', quantity: { gt: 0 } },
    select: { id: true, name: true, producer: true, vintage: true, type: true, quantity: true, status: true, drinkFrom: true, drinkUntil: true, agingPotential: true },
  });
  return buildPlan(wines, { horizon: Math.min(Math.max(Number(horizon) || 10, 3), 25) });
}
