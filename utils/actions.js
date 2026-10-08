"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import prisma from "./db";
import { auth } from "./auth";
import { decryptSecret, encryptSecret } from "./aiSecrets";
import { getProviderDefinition, isKnownProvider, listProviderDefinitions } from "./aiProviderRegistry";
import { validateProviderBaseUrl } from "./aiUrlSecurity";
import { listProviderModels } from "./aiProviders";
import { shareUrlFor } from "./share";
import { LIMITS, rateLimit, tooManyRequestsMessage } from "./rateLimit";
import { listUserObjects, objectKeyFromUrl, removeObjects } from "./storage";
import { isTheme, THEME_COOKIE, THEME_COOKIE_MAX_AGE } from "./themes";
import { configuredBasePath } from "./appPath.mjs";
import { sortByUrgency } from "./cellar";

// ─────────────────────────────────────────
// HELPER - obține userul curent
// ─────────────────────────────────────────

async function getCurrentUser() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    throw new Error("Neautentificat");
  }

  return session.user;
}

// ─────────────────────────────────────────
// HELPER - istoric acțiuni (WineLog)
// ─────────────────────────────────────────

function serializeForLog(value) {
  return value instanceof Date ? value.toISOString() : value ?? null;
}

function diffWine(before, after) {
  const changes = {};
  for (const [key, next] of Object.entries(after)) {
    if (key === 'updatedAt' || !(key in before)) continue;
    const from = serializeForLog(before[key]);
    const to = serializeForLog(next);
    if (JSON.stringify(from) !== JSON.stringify(to)) changes[key] = { from, to };
  }
  return changes;
}

async function logWineAction({ wineId, userId, action, details }) {
  try {
    await prisma.wineLog.create({ data: { wineId, userId, action, details } });
  } catch (error) {
    // Istoricul nu trebuie să blocheze acțiunea principală
    console.error(`[wine-log] ${action} failed:`, error.message);
  }
}

// ─────────────────────────────────────────
// HELPER - imagini care nu mai sunt folosite
// ─────────────────────────────────────────

// Șterge din MinIO imaginile care nu mai sunt referite de niciun vin sau avatar
async function releaseImages(urls) {
  const keys = [];
  for (const url of new Set(urls.filter(Boolean))) {
    const key = objectKeyFromUrl(url);
    if (!key) continue;
    const [wineRefs, userRefs] = await Promise.all([
      prisma.wine.count({ where: { OR: [{ labelImageUrl: url }, { bottleImageUrl: url }] } }),
      prisma.user.count({ where: { image: url } }),
    ]);
    if (wineRefs + userRefs === 0) keys.push(key);
  }
  await removeObjects(keys);
}

// ─────────────────────────────────────────
// VALIDARE - schema Zod pentru vin
// ─────────────────────────────────────────

const WineSchema = z.object({
  name: z.string().min(1, "Numele este obligatoriu"),
  producer: z.string().optional(),
  country: z.string().optional(),
  region: z.string().optional(),
  subregion: z.string().optional(),
  type: z.enum(["RED", "WHITE", "ROSE", "SPARKLING", "DESSERT", "FORTIFIED"]),
  color: z.enum(["RED", "WHITE", "ROSE", "ORANGE"]).optional(),
  vintage: z.coerce.number().min(1800).max(new Date().getFullYear()).optional(),
  grapeVarieties: z.array(z.string()).default([]),
  alcoholPercentage: z.coerce.number().min(0).max(100).optional(),
  quantity: z.coerce.number().min(0).default(1),
  cellarLocation: z.string().optional(),
  purchaseDate: z.coerce.date().optional(),
  purchasePrice: z.coerce.number().min(0).optional(),
  estimatedValue: z.coerce.number().min(0).optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
  tastingNotes: z.string().optional(),
  servingTemperature: z.string().optional(),
  foodPairing: z.array(z.string()).default([]),
  agingPotential: z.string().optional(),
  aromaProfile: z.array(z.string()).default([]),
  drinkFrom: z.coerce.number().min(1900).max(2100).optional().nullable(),
  drinkUntil: z.coerce.number().min(1900).max(2100).optional().nullable(),
  bottleSize: z.string().default("0.75L"),
  bottleImageUrl: z.string().url().optional().or(z.literal("")),
  labelImageUrl: z.string().url().optional().or(z.literal("")),
  isFavorite: z.coerce.boolean().default(false),
  consumptionDate: z.coerce.date().optional(),
  status: z.enum(["IN_CELLAR", "CONSUMED", "SOLD", "GIFTED"]).default("IN_CELLAR"),
});

// ─────────────────────────────────────────
// WINES - CRUD
// ─────────────────────────────────────────

export async function getWines(filters = {}) {
  const user = await getCurrentUser();

  const where = { userId: user.id };

  if (filters.type) where.type = filters.type;
  // „all” = și istoricul (consumate, vândute, dăruite)
  if (filters.status && filters.status !== 'all') where.status = filters.status;
  if (filters.zone) where.cellarLocation = { contains: filters.zone.trim(), mode: 'insensitive' };
  if (filters.country) where.country = { equals: filters.country, mode: 'insensitive' };

  if (filters.isFavorite === 'true') where.isFavorite = true;
  if (filters.vintage) where.vintage = parseInt(filters.vintage);
  if (filters.vintageMin || filters.vintageMax) {
    where.vintage = {};
    if (filters.vintageMin) where.vintage.gte = parseInt(filters.vintageMin);
    if (filters.vintageMax) where.vintage.lte = parseInt(filters.vintageMax);
  }
  if (filters.ratingMin) where.rating = { gte: parseInt(filters.ratingMin) };
  if (filters.priceMax) where.purchasePrice = { lte: parseFloat(filters.priceMax) };

  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: 'insensitive' } },
      { producer: { contains: filters.search, mode: 'insensitive' } },
      { region: { contains: filters.search, mode: 'insensitive' } },
      { country: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  const SORT_MAP = {
    newest: { createdAt: 'desc' },
    oldest: { createdAt: 'asc' },
    name_asc: { name: 'asc' },
    name_desc: { name: 'desc' },
    vintage_desc: { vintage: 'desc' },
    vintage_asc: { vintage: 'asc' },
    price_desc: { purchasePrice: 'desc' },
    price_asc: { purchasePrice: 'asc' },
    rating_desc: { rating: 'desc' },
    rating_asc: { rating: 'asc' },
  };
  const orderBy = SORT_MAP[filters.sort] ?? { createdAt: 'desc' };

  const PAGE_SIZE = parseInt(filters.pageSize) || 24;
  const page = Math.max(1, parseInt(filters.page) || 1);
  const skip = (page - 1) * PAGE_SIZE;

  // Urgența nu e o coloană: se sortează în memorie (o pivniță personală are sute de vinuri, nu milioane)
  if (filters.sort === 'urgency') {
    const all = sortByUrgency(await prisma.wine.findMany({ where }));
    return {
      wines: all.slice(skip, skip + PAGE_SIZE),
      total: all.length,
      page,
      pageSize: PAGE_SIZE,
      totalPages: Math.ceil(all.length / PAGE_SIZE),
    };
  }

  const [wines, total] = await Promise.all([
    prisma.wine.findMany({ where, orderBy, skip, take: PAGE_SIZE }),
    prisma.wine.count({ where }),
  ]);

  return {
    wines,
    total,
    page,
    pageSize: PAGE_SIZE,
    totalPages: Math.ceil(total / PAGE_SIZE),
  };
}

export async function getWineCountries() {
  const user = await getCurrentUser();
  const results = await prisma.wine.findMany({
    where: { userId: user.id, country: { not: null } },
    select: { country: true },
    distinct: ['country'],
    orderBy: { country: 'asc' },
  });
  return results.map(r => r.country).filter(Boolean);
}

export async function getWineById(id) {
  const user = await getCurrentUser();

  const wine = await prisma.wine.findUnique({ where: { id } });

  if (!wine) throw new Error("Vinul nu a fost găsit");
  if (wine.userId !== user.id) throw new Error("Acces interzis");

  return wine;
}

export async function createWine(formData) {
  const user = await getCurrentUser();

  const raw = Object.fromEntries(formData.entries());

  const grapeVarieties = raw.grapeVarieties ? JSON.parse(raw.grapeVarieties) : [];
  const foodPairing = raw.foodPairing ? JSON.parse(raw.foodPairing) : [];
  const aromaProfile = raw.aromaProfile ? JSON.parse(raw.aromaProfile) : [];

  const parsed = WineSchema.safeParse({
    ...raw,
    grapeVarieties,
    foodPairing,
    aromaProfile,
    drinkFrom: raw.drinkFrom ? parseInt(raw.drinkFrom) : undefined,
    drinkUntil: raw.drinkUntil ? parseInt(raw.drinkUntil) : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const wine = await prisma.wine.create({
    data: {
      ...parsed.data,
      userId: user.id,
      bottleImageUrl: parsed.data.bottleImageUrl || null,
      labelImageUrl: parsed.data.labelImageUrl || null,
      drinkFrom: parsed.data.drinkFrom ?? null,
      drinkUntil: parsed.data.drinkUntil ?? null,
    },
  });

  await logWineAction({
    wineId: wine.id,
    userId: user.id,
    action: 'ADDED',
    details: { name: wine.name, quantity: wine.quantity, purchasePrice: wine.purchasePrice },
  });

  revalidatePath("/wines");
  redirect("/wines");
}

export async function updateWine(id, formData) {
  const user = await getCurrentUser();

  const existing = await prisma.wine.findUnique({ where: { id } });
  if (!existing) throw new Error("Vinul nu a fost găsit");
  if (existing.userId !== user.id) throw new Error("Acces interzis");

  const raw = Object.fromEntries(formData.entries());

  const grapeVarieties = raw.grapeVarieties ? JSON.parse(raw.grapeVarieties) : [];
  const foodPairing = raw.foodPairing ? JSON.parse(raw.foodPairing) : [];
  const aromaProfile = raw.aromaProfile ? JSON.parse(raw.aromaProfile) : [];

  const parsed = WineSchema.safeParse({
    ...raw,
    grapeVarieties,
    foodPairing,
    aromaProfile,
    drinkFrom: raw.drinkFrom ? parseInt(raw.drinkFrom) : undefined,
    drinkUntil: raw.drinkUntil ? parseInt(raw.drinkUntil) : undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors };
  }

  const updated = await prisma.wine.update({
    where: { id },
    data: {
      ...parsed.data,
      bottleImageUrl: parsed.data.bottleImageUrl || null,
      labelImageUrl: parsed.data.labelImageUrl || null,
      drinkFrom: parsed.data.drinkFrom ?? null,
      drinkUntil: parsed.data.drinkUntil ?? null,
    },
  });

  await releaseImages(
    [existing.labelImageUrl, existing.bottleImageUrl].filter(
      (url) => url && url !== updated.labelImageUrl && url !== updated.bottleImageUrl,
    ),
  );

  const changes = diffWine(existing, updated);
  if (Object.keys(changes).length) {
    await logWineAction({ wineId: id, userId: user.id, action: 'UPDATED', details: { changes } });
  }

  revalidatePath("/wines");
  revalidatePath(`/wines/${id}`);
  redirect(`/wines/${id}`);
}

export async function deleteWine(id) {
  const user = await getCurrentUser();

  const wine = await prisma.wine.findUnique({ where: { id } });
  if (!wine) throw new Error("Vinul nu a fost găsit");
  if (wine.userId !== user.id) throw new Error("Acces interzis");

  // Log-ul rămâne după ștergere (wineId devine null prin onDelete: SetNull)
  await logWineAction({
    wineId: id,
    userId: user.id,
    action: 'DELETE',
    details: { name: wine.name, producer: wine.producer, vintage: wine.vintage, quantity: wine.quantity },
  });
  await prisma.wine.delete({ where: { id } });
  await releaseImages([wine.labelImageUrl, wine.bottleImageUrl]);

  revalidatePath("/wines");
  redirect("/wines");
}

export async function toggleFavorite(id) {
  const user = await getCurrentUser();

  const wine = await prisma.wine.findUnique({ where: { id } });
  if (!wine || wine.userId !== user.id) throw new Error("Acces interzis");

  await prisma.wine.update({
    where: { id },
    data: { isFavorite: !wine.isFavorite },
  });

  await logWineAction({
    wineId: id,
    userId: user.id,
    action: 'UPDATED',
    details: { changes: { isFavorite: { from: wine.isFavorite, to: !wine.isFavorite } } },
  });

  revalidatePath("/wines");
  revalidatePath(`/wines/${id}`);
}

export async function consumeWine(id, quantity = 1) {
  const user = await getCurrentUser();
  const amount = Number.parseInt(quantity, 10);
  if (!Number.isInteger(amount) || amount < 1) return { error: 'Cantitate invalidă' };

  const result = await prisma.$transaction(async (tx) => {
    const wine = await tx.wine.findFirst({ where: { id, userId: user.id } });
    if (!wine) return { error: 'Vinul nu a fost găsit' };

    // Decrement condiționat: evită cantități negative la click-uri simultane
    const { count } = await tx.wine.updateMany({
      where: { id, userId: user.id, quantity: { gte: amount } },
      data: { quantity: { decrement: amount } },
    });
    if (count === 0) return { error: `Mai ai doar ${wine.quantity} sticl${wine.quantity === 1 ? 'ă' : 'e'}` };

    const remaining = wine.quantity - amount;
    if (remaining === 0) {
      await tx.wine.update({
        where: { id },
        data: { status: 'CONSUMED', consumptionDate: new Date() },
      });
    }

    // Direct (nu prin logWineAction): o eroare înghițită ar lăsa tranzacția Postgres abortată
    await tx.wineLog.create({
      data: {
        wineId: id,
        userId: user.id,
        action: 'CONSUMED',
        details: { quantityConsumed: amount, remainingQuantity: remaining },
      },
    });

    return { success: true, remaining };
  });

  if (result.success) {
    revalidatePath("/wines");
    revalidatePath(`/wines/${id}`);
    revalidatePath("/dashboard");
    revalidatePath("/stats");
  }
  return result;
}

// ─────────────────────────────────────────
// STATISTICI pentru Dashboard
// ─────────────────────────────────────────

export async function getDashboardStats() {
  const user = await getCurrentUser();

  const wines = await prisma.wine.findMany({
    where: { userId: user.id },
    select: { type: true, status: true, quantity: true, estimatedValue: true },
  });

  // Sticle și valoare = doar ce e fizic în pivniță; valoarea e per sticlă × cantitate
  const inCellar = wines.filter(w => w.status === 'IN_CELLAR');
  const totalBottles = inCellar.reduce((sum, w) => sum + (w.quantity ?? 0), 0);
  const totalValue = inCellar.reduce((sum, w) => sum + (w.estimatedValue ?? 0) * (w.quantity ?? 0), 0);

  const byType = wines.reduce((acc, w) => {
    acc[w.type] = (acc[w.type] ?? 0) + 1;
    return acc;
  }, {});

  const byStatus = wines.reduce((acc, w) => {
    acc[w.status] = (acc[w.status] ?? 0) + 1;
    return acc;
  }, {});

  return {
    totalBottles,
    totalValue,
    totalWines: wines.length,
    byType,
    byStatus,
  };
}

// Pivniță (2.4): sumarul din antet și zonele pentru filtru, din sticlele aflate în pivniță
export async function getCellarOverview() {
  const user = await getCurrentUser();
  const wines = await prisma.wine.findMany({
    where: { userId: user.id, status: 'IN_CELLAR', quantity: { gt: 0 } },
    select: { type: true, quantity: true, estimatedValue: true, country: true, cellarLocation: true },
  });
  const zones = new Map();
  for (const wine of wines) {
    const label = wine.cellarLocation?.trim();
    if (label && !zones.has(label.toLowerCase())) zones.set(label.toLowerCase(), label);
  }
  const valued = wines.filter((wine) => wine.estimatedValue > 0);
  return {
    wines,
    bottles: wines.reduce((sum, wine) => sum + wine.quantity, 0),
    value: valued.length ? valued.reduce((sum, wine) => sum + wine.estimatedValue * wine.quantity, 0) : null,
    countries: new Set(wines.filter((wine) => wine.country?.trim()).map((wine) => wine.country.trim().toLowerCase())).size,
    zones: [...zones.values()].sort((a, b) => a.localeCompare(b, 'ro')),
  };
}

// Acasă (2.4): sticlele din pivniță, pentru recomandare, „De băut curând”, cifre și zone (utils/home.js)
export async function getHomeWines() {
  const user = await getCurrentUser();
  const [wines, profile] = await Promise.all([
    prisma.wine.findMany({
      where: { userId: user.id, status: 'IN_CELLAR', quantity: { gt: 0 } },
      select: {
        id: true, name: true, producer: true, vintage: true, type: true, color: true,
        country: true, region: true, cellarLocation: true, quantity: true, status: true,
        estimatedValue: true, drinkFrom: true, drinkUntil: true,
        foodPairing: true, servingTemperature: true,
      },
    }),
    prisma.user.findUnique({ where: { id: user.id }, select: { cellarName: true } }),
  ]);
  return { wines, cellarName: profile?.cellarName ?? null };
}

// ─────────────────────────────────────────
// PROFIL
// ─────────────────────────────────────────

export async function getProfile() {
  const user = await getCurrentUser();
  return prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true, name: true, email: true,
      image: true, role: true, createdAt: true,
      cellarName: true,
      _count: { select: { wines: true } },
    },
  });
}

export async function updateProfile(formData) {
  const user = await getCurrentUser();
  const name = formData.get('name')?.toString().trim();
  const image = formData.get('image')?.toString().trim() || null;

  if (!name || name.length < 2) {
    return { error: { name: ['Numele trebuie să aibă minim 2 caractere'] } };
  }

  const previous = await prisma.user.findUnique({ where: { id: user.id }, select: { image: true } });
  await prisma.user.update({
    where: { id: user.id },
    data: { name, image, updatedAt: new Date() },
  });
  if (previous?.image && previous.image !== image) await releaseImages([previous.image]);

  revalidatePath('/profile');
  revalidatePath('/settings');
}

export async function updatePassword(formData) {
  const user = await getCurrentUser();
  const currentPassword = formData.get('currentPassword')?.toString();
  const newPassword = formData.get('newPassword')?.toString();
  const confirmPassword = formData.get('confirmPassword')?.toString();

  if (!currentPassword || !newPassword || !confirmPassword) {
    return { error: 'Completează toate câmpurile' };
  }
  if (newPassword.length < 8) {
    return { error: 'Parola nouă trebuie să aibă minim 8 caractere' };
  }
  if (newPassword !== confirmPassword) {
    return { error: 'Parolele nu coincid' };
  }

  const limited = rateLimit(`password:${user.id}`, LIMITS.passwordChange);
  if (!limited.ok) return { error: tooManyRequestsMessage(limited.retryAfter) };

  try {
    await auth.api.changePassword({
      body: { currentPassword, newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch (error) {
    if (error?.body?.code === 'INVALID_PASSWORD') return { error: 'Parola curentă e incorectă' };
    console.error('[password] change failed:', error?.body?.code || error?.message);
    return { error: 'Eroare la schimbarea parolei' };
  }

  return { success: true };
}

export async function deleteAccount() {
  const user = await getCurrentUser();

  // Imaginile se listează înainte, ca să nu rămână fișiere orfane după ștergerea contului
  const imageKeys = await listUserObjects(user.id).catch((error) => {
    console.error('[account] list images failed:', error.message);
    return [];
  });

  await prisma.wine.deleteMany({ where: { userId: user.id } });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  await prisma.user.delete({ where: { id: user.id } });
  await removeObjects(imageKeys);

  redirect('/sign-in');
}

// ─────────────────────────────────────────
// STATISTICI AVANSATE
// ─────────────────────────────────────────

export async function getAdvancedStats() {
  const user = await getCurrentUser();
  const wines = await prisma.wine.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      name: true,
      producer: true,
      country: true,
      type: true,
      rating: true,
      purchasePrice: true,
      estimatedValue: true,
      quantity: true,
      purchaseDate: true,
      vintage: true,
      agingPotential: true,
      drinkFrom: true,
      drinkUntil: true,
      status: true,
      labelImageUrl: true,
      bottleImageUrl: true,
    },
  });

  const topWines = wines
    .filter(w => w.rating != null)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);

  const byCountry = wines.reduce((acc, w) => {
    if (!w.country) return acc;
    acc[w.country] = (acc[w.country] ?? 0) + 1;
    return acc;
  }, {});

  const now = new Date();
  const currentYear = now.getFullYear();

  const monthlyData = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const label = d.toLocaleDateString('ro-RO', { month: 'short', year: '2-digit' });
    const count = wines.filter(w => {
      if (!w.purchaseDate) return false;
      const pd = new Date(w.purchaseDate);
      return pd.getFullYear() === d.getFullYear() && pd.getMonth() === d.getMonth();
    }).length;
    monthlyData.push({ label, count });
  }

  const withPrice = wines.filter(w => w.purchasePrice != null && w.purchasePrice > 0);
  const prices = withPrice.map(w => w.purchasePrice);
  const avgPrice = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
  const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
  const mostExpensive = [...withPrice].sort((a, b) => b.purchasePrice - a.purchasePrice)[0] ?? null;

  // ── VINURI DEPĂȘITE (trecut de vârf) — drinkUntil < currentYear ──
  const overdueWines = wines
    .filter(w => {
      if (w.status !== 'IN_CELLAR') return false;
      if (w.drinkUntil != null) return w.drinkUntil < currentYear;
      // fallback: agingPotential cu an maxim în trecut
      if (w.agingPotential) {
        const match = w.agingPotential.match(/(\d{4})/g);
        if (match) {
          const maxYear = Math.max(...match.map(Number));
          return maxYear < currentYear;
        }
      }
      return false;
    })
    .map(w => {
      const drinkFrom = w.drinkFrom ?? null;
      const drinkUntil = w.drinkUntil ?? null;
      return { ...w, drinkFrom, drinkUntil };
    })
    .sort((a, b) => (a.drinkUntil ?? 0) - (b.drinkUntil ?? 0)); // cele mai vechi primele

  // ── VINURI ÎN FEREASTRĂ sau aproape (nearMaturity) ──
  const nearMaturity = wines
    .filter(w => {
      if (w.status !== 'IN_CELLAR') return false;
      if (w.drinkFrom != null || w.drinkUntil != null) {
        const until = w.drinkUntil ?? w.drinkFrom;
        const from = w.drinkFrom ?? w.drinkUntil;
        // În fereastră SAU urmează în 3 ani (și nu e depășit)
        return until >= currentYear && from <= currentYear + 3;
      }
      if (!w.agingPotential) return false;
      const match = w.agingPotential.match(/(\d{4})/g);
      if (!match) return false;
      const readyYear = Math.min(...match.map(Number));
      return readyYear >= currentYear && readyYear <= currentYear + 3;
    })
    .map(w => {
      let readyYear;
      if (w.drinkFrom != null || w.drinkUntil != null) {
        readyYear = w.drinkFrom ?? w.drinkUntil;
      } else {
        const match = w.agingPotential.match(/(\d{4})/g);
        readyYear = Math.min(...match.map(Number));
      }
      return { ...w, readyYear };
    })
    .sort((a, b) => a.readyYear - b.readyYear)
    .slice(0, 5);

  return {
    topWines,
    byCountry,
    monthlyData,
    priceStats: { avg: avgPrice, max: maxPrice, min: minPrice, mostExpensive },
    nearMaturity,
    overdueWines, // ← NOU
  };
}


export async function updateCellarName(name) {
  const user = await getCurrentUser();

  const trimmed = name?.toString().trim();
  if (!trimmed || trimmed.length < 1) {
    return { error: 'Numele nu poate fi gol' };
  }
  if (trimmed.length > 50) {
    return { error: 'Maxim 50 de caractere' };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { cellarName: trimmed, updatedAt: new Date() },
  });

  revalidatePath('/', 'layout');
  return { success: true };
}

// ─────────────────────────────────────────
// PARTAJARE COLECȚIE (opt-in)
// ─────────────────────────────────────────

const newShareId = () => randomBytes(16).toString("base64url");

export async function setCollectionSharing(enabled) {
  const user = await getCurrentUser();
  const current = await prisma.user.findUnique({ where: { id: user.id }, select: { shareId: true } });

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      shareEnabled: Boolean(enabled),
      // Prima activare generează linkul; la reactivare se păstrează cel vechi
      ...(enabled && !current?.shareId ? { shareId: newShareId() } : {}),
    },
    select: { shareId: true, shareEnabled: true },
  });

  revalidatePath("/settings");
  return { success: true, enabled: updated.shareEnabled, shareUrl: shareUrlFor(updated.shareId) };
}

export async function regenerateShareLink() {
  const user = await getCurrentUser();
  // Linkul vechi devine invalid imediat
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { shareId: newShareId() },
    select: { shareId: true, shareEnabled: true },
  });

  revalidatePath("/settings");
  return { success: true, enabled: updated.shareEnabled, shareUrl: shareUrlFor(updated.shareId) };
}

export async function getAIAgents() {
  const user = await getCurrentUser();
  return prisma.aIAgent.findMany({
    where: { userId: user.id },
    orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true, name: true, provider: true, providerType: true, baseUrl: true, model: true,
      billingType: true, capabilities: true,
      priority: true, timeoutMs: true, maxRetries: true, weight: true,
      lastStatus: true, lastError: true, suggestedModel: true, lastCheckedAt: true,
    },
  });
}

export async function saveAIAgent(input) {
  const user = await getCurrentUser();
  const name = input?.name?.toString().trim();
  const provider = input?.provider?.toString();
  const model = input?.model?.toString().trim();
  if (!name || name.length > 80) return { error: 'Numele agentului este obligatoriu și are maximum 80 de caractere' };
  if (!isKnownProvider(provider)) return { error: 'Provider AI invalid' };
  if (!model) return { error: 'Model ID este obligatoriu. Poți introduce manual modelul.' };

  const definition = getProviderDefinition(provider);
  let baseUrl = input.baseUrl?.toString().trim() || definition.baseUrl || null;
  if (provider === 'openai-compatible' && !baseUrl) return { error: 'Base URL este obligatoriu pentru providerul custom' };
  if (baseUrl && (provider === 'openai-compatible' || input.providerType === 'custom')) {
    try {
      baseUrl = await validateProviderBaseUrl(baseUrl);
    } catch (error) {
      return { error: error.message };
    }
  }

  const values = {
    name,
    provider,
    providerType: input.providerType?.toString() || definition.type,
    baseUrl,
    model,
    billingType: input.billingType?.toString() || definition.billingType || 'UNKNOWN',
    capabilities: input.capabilities || definition.capabilities || {},
    metadata: input.metadata || null,
    enabled: input.enabled !== false,
    priority: Math.max(0, Number(input.priority) || 0),
    timeoutMs: Math.min(60000, Math.max(3000, Number(input.timeoutMs) || 20000)),
    maxRetries: Math.min(3, Math.max(0, Number(input.maxRetries) || 1)),
    weight: Math.min(10, Math.max(0.1, Number(input.weight) || 1)),
  };
  const apiKey = input.apiKey?.toString().trim();

  if (input.id) {
    const existing = await prisma.aIAgent.findFirst({ where: { id: input.id, userId: user.id } });
    if (!existing) return { error: 'Agentul nu a fost găsit' };
    if (apiKey) values.encryptedApiKey = encryptSecret(apiKey);
    await prisma.aIAgent.update({ where: { id: existing.id }, data: values });
  } else {
    if (!apiKey) return { error: 'Cheia API este obligatorie pentru un agent nou' };
    await prisma.aIAgent.create({
      data: { ...values, encryptedApiKey: encryptSecret(apiKey), userId: user.id },
    });
  }
  revalidatePath('/settings');
  return { success: true };
}

export async function getAIProviderCatalog() {
  return listProviderDefinitions();
}

export async function discoverAIModels(input) {
  const user = await getCurrentUser();
  const provider = input?.provider?.toString();
  let apiKey = input?.apiKey?.toString().trim();
  if (!apiKey && input?.id) {
    const existing = await prisma.aIAgent.findFirst({ where: { id: input.id, userId: user.id } });
    if (existing) apiKey = decryptSecret(existing.encryptedApiKey);
  }
  if (!provider || !apiKey) return { status: 'ERROR', error: 'Providerul și cheia API sunt obligatorii' };
  try {
    const models = await listProviderModels({
      provider,
      providerType: input.providerType,
      baseUrl: input.baseUrl,
      apiKey,
      timeoutMs: 20000,
      capabilities: input.capabilities,
    });
    return models.length
      ? { status: 'SUCCESS', models: models.slice(0, 500) }
      : { status: 'UNSUPPORTED', models: [], error: 'Nu am putut încărca automat modelele acestui provider.' };
  } catch (error) {
    return {
      status: error.providerStatus || (error.status === 401 || error.status === 403 ? 'AUTH_ERROR' : error.status === 429 ? 'RATE_LIMITED' : 'ERROR'),
      error: 'Nu am putut încărca lista de modele.',
    };
  }
}

export async function testAIModelConfiguration(input) {
  await getCurrentUser();
  const provider = input?.provider?.toString();
  const model = input?.model?.toString().trim();
  const apiKey = input?.apiKey?.toString().trim();
  if (!provider || !model || !apiKey) return { status: 'ERROR', error: 'Providerul, modelul și cheia API sunt obligatorii' };
  try {
    const models = await listProviderModels({ provider, providerType: input.providerType, baseUrl: input.baseUrl, apiKey, timeoutMs: 20000, capabilities: input.capabilities });
    const selected = models.find((item) => item.id === model);
    if (!selected && models.length) return { status: 'MODEL_UNAVAILABLE', error: 'Modelul nu apare în catalogul providerului.' };
    if (selected?.imageInput === false) return { status: 'IMAGE_UNSUPPORTED', error: 'Modelul nu poate analiza imagini.' };
    return { status: selected?.imageInput === true ? 'SUCCESS' : 'IMAGE_UNKNOWN', model: selected || { id: model, name: model } };
  } catch (error) {
    return { status: error.providerStatus || 'ERROR', error: 'Nu am putut verifica modelul. Poți salva și testa ulterior.' };
  }
}

export async function testAIAgent(id) {
  const user = await getCurrentUser();
  const agent = await prisma.aIAgent.findFirst({ where: { id, userId: user.id } });
  if (!agent) return { error: 'Agentul nu a fost găsit' };

  try {
    const models = await listProviderModels({
      ...agent,
      apiKey: decryptSecret(agent.encryptedApiKey),
    });
    const selected = models.find((model) => model.id === agent.model);
    const status = selected && (agent.capabilities?.imageInput === false || selected.imageInput === false)
      ? 'Needs attention'
      : selected
        ? 'Healthy'
        : models.length
          ? 'Model unavailable'
          : 'Model availability unknown';
    await prisma.aIAgent.update({
      where: { id: agent.id },
      data: { lastStatus: status, lastError: status === 'Healthy' ? null : 'Nu s-a putut confirma disponibilitatea sau suportul de imagini', lastCheckedAt: new Date(), suggestedModel: models.find((model) => model.imageInput)?.id || null },
    });
    return { success: true, status, models: models.slice(0, 200) };
  } catch (error) {
    const message = error.message || 'Provider unavailable';
    const status = error.status === 401 || error.status === 403 ? 'Invalid credentials' : error.status === 404 ? 'Model unavailable' : error.status === 429 ? 'Rate limited' : 'Provider unavailable';
    await prisma.aIAgent.update({ where: { id: agent.id }, data: { lastStatus: status, lastError: message.slice(0, 500), lastCheckedAt: new Date() } });
    return { error: message, status };
  }
}

export async function deleteAIAgent(id) {
  const user = await getCurrentUser();
  await prisma.aIAgent.deleteMany({ where: { id, userId: user.id } });
  revalidatePath('/settings');
  return { success: true };
}

// ─────────────────────────────────────────
// TEMĂ (DESIGN-011)
// ─────────────────────────────────────────

export async function updateTheme(theme) {
  const user = await getCurrentUser();
  if (!isTheme(theme)) throw new Error("Temă necunoscută");

  await prisma.user.update({ where: { id: user.id }, data: { theme } });
  // Cookie-ul aplică tema pe acest dispozitiv înainte de prima afișare; DB-ul o duce pe celelalte
  (await cookies()).set(THEME_COOKIE, theme, {
    path: configuredBasePath() || "/",
    maxAge: THEME_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
  return { success: true, theme };
}
