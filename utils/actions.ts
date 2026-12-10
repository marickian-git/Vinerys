"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { getTranslations } from "next-intl/server";
import roMessages from "../messages/ro.json";
import type { Translate } from "./translator";
import { z } from "zod";
import { WineInputSchema, parseWineForm } from "../schemas/wine";
import { duplicateKey } from "./csvImport";
import { DEFAULT_CURRENCY, convert, isCurrency } from "./currency";
import { getRates } from "../server/fx";
import { buildWrapped } from "./wrapped";
import { pendingFollowUps } from "./followUp";
import { evaluateBadges, nextChallenge } from "./badges";
import { buildPlan } from "./planner";
import { normalizeWineData } from "./normalize";
import { countsBy, monthlySeries, nearMaturityWines, overdueWines } from "./stats";
import { CellarNameSchema, PasswordChangeSchema, ProfileInputSchema, firstIssueMessage } from "../schemas/account";
import { AIAgentInputSchema } from "../schemas/ai";
import prisma from "./db";
import { releaseImages } from "../server/media";
import {
  cellarValueFor, consumeWineForUser, createWineForUser, dashboardStats, deleteWineForUser, getWineForUser,
  listWines, toggleFavoriteForUser, updateWineForUser, userLocations,
} from "../server/wines";
import { createTastingForUser, listTastings, syncWineRating, tastingData } from "../server/tastings";
import { addWineLot, lotsForWine } from "../server/lots";
import { reconcileLots } from "./lots";
import { RECEIPT_MAX_ITEMS, type Receipt, matchCellarWine, normalizeReceipt, receiptPrompt } from "./receipt";
import { clearSlot, createRack, deleteRack, moveSlot, placeWine, racksFor, setSlotBottles, slotsForWine, updateRack } from "../server/cellarMap";
import { similarInCellar, tasteProfileFor } from "../server/taste";
import { parseSommelierReply, runSommelier } from "../server/sommelier";
import { valueReportFor } from "../server/valuation";
import { weekendPlanFor } from "../server/push";
import { addItem, createList, deleteList, listsFor, removeItem, reserveItem, togglePurchased, updateList } from "../server/lists";
import { ListInputSchema, ListItemInputSchema, ReserveSchema } from "../schemas/list";
import { runTool } from "../server/sommelierTools";
import { predictPreference } from "./tasteProfile";
import { mergeVoiceResult, parseWineSpeech, voicePrompt } from "./voiceParse";
import { dishFromPhotoPrompt, foodToWinePrompt, heuristicMatch, normalizeDish, normalizeFoodPicks, pairingCandidates, rankPicks } from "./foodToWine";
import { auth } from "./auth";
import { decryptSecret, encryptSecret } from "./aiSecrets";
import { getProviderDefinition, isKnownProvider, listProviderDefinitions } from "./aiProviderRegistry";
import { validateProviderBaseUrl } from "./aiUrlSecurity";
import { generateWithAgents, listProviderModels , type AgentConfig } from "./aiProviders";
import { normalizePairing, pairingKey, pairingPrompt } from "./pairing";
import { platformRequestsThisMonth, recordAIUsage } from "./aiUsage";
import { type QuotaKind, chooseAgents, monthStart, platformAgents, quotaFor } from "./platformAI";
import { cellarInviteUrlFor, listShareUrlFor, shareUrlFor } from "./share";
import { LIMITS, rateLimit } from "./rateLimit";
import { listUserObjects, removeObjects } from "./storage";
import { isTheme, THEME_COOKIE, THEME_COOKIE_MAX_AGE } from "./themes";
import { isLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, localeFromRequestHeaders } from "./locale";
import { configuredBasePath } from "./appPath.mjs";
import { createLogger, serializeError } from './logger';
import { forbidden, unauthenticated } from './errors';
import { acceptInvite, cellarScopeFor, cellarsFor, createInvite, leaveCellar, membersOf, removeMember, setActiveCellar } from '../server/cellars';
import { type CellarRole, canEdit } from './cellars';

// Mesajele de eroare pentru utilizator, în limba interfeței (messages/*.json → errors)
async function serverError(key: string, values?: Record<string, string | number>): Promise<string> {
  const t = (await getTranslations('errors')) as unknown as Translate;
  return t(key, values);
}

// Validările zod (schemas/) și erorile din server/ au mesajele în română, comune cu API-ul v1. Aici le traducem
// în limba interfeței, după textul românesc din messages/ro.json (validation, errors); un mesaj necunoscut rămâne cum e
const ROMANIAN_KEYS = new Map(['validation', 'errors'].flatMap((namespace) => (
  Object.entries((roMessages as Record<string, Record<string, unknown>>)[namespace]).filter(([, text]) => typeof text === 'string' && !text.includes('{')).map(([key, text]) => [text, `${namespace}.${key}`])
)));
async function localized(message: string) {
  const key = ROMANIAN_KEYS.get(message);
  if (!key) return message;
  const t = await getTranslations();
  return t(key);
}
async function localizedIssue(error: Parameters<typeof firstIssueMessage>[0]) {
  return localized(firstIssueMessage(error));
}
async function localizedFieldErrors(fieldErrors: unknown) {
  if (typeof fieldErrors === 'string') return localized(fieldErrors);
  if (!fieldErrors || typeof fieldErrors !== 'object') return fieldErrors;
  const entries = await Promise.all(Object.entries(fieldErrors).map(async ([field, messages]) => [field, await Promise.all(((messages as string[]) ?? []).map(localized))]));
  return Object.fromEntries(entries);
}

const logger = createLogger('actions');

const STATS_WINE_SELECT = {
  id: true, name: true, producer: true, country: true, type: true, rating: true,
  purchasePrice: true, estimatedValue: true, quantity: true, purchaseDate: true, vintage: true,
  agingPotential: true, drinkFrom: true, drinkUntil: true, status: true,
  labelImageUrl: true, bottleImageUrl: true,
};

// ─────────────────────────────────────────
// HELPER - obține userul curent
// ─────────────────────────────────────────

// cache(): o singură citire a sesiunii pe request, chiar dacă pagina apelează mai multe acțiuni (DATA-006)
const getCurrentUser = cache(async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    throw unauthenticated();
  }

  return session.user;
});

// Pivnița activă (1.2 / 4.9, D15): vinurile, loturile, istoricul și degustările se citesc și se scriu pe proprietarul ei.
// cellarReader / cellarWriter întorc utilizatorul cu id = proprietarul pivniței și actorId = cine e logat; agenții AI,
// cotele, limitele de cereri și setările rămân pe actorId.
const getCellar = cache(async () => {
  const user = await getCurrentUser();
  return { user, ...(await cellarScopeFor(user.id)) };
});
async function cellarReader() {
  const { user, scopeId } = await getCellar();
  return { ...user, id: scopeId, actorId: user.id };
}
async function cellarWriter() {
  const { user, scopeId, role } = await getCellar();
  if (!canEdit(role)) throw forbidden();
  return { ...user, id: scopeId, actorId: user.id };
}

// ─────────────────────────────────────────
// WINES - CRUD
// ─────────────────────────────────────────

export async function getWines(filters = {}) {
  const user = await cellarReader();
  return listWines(user.id, filters);
}

// Locațiile folosite deja, deduplicate (pentru autocomplete în formular)
export async function getCellarLocations() {
  const user = await cellarReader();
  return userLocations(user.id);
}

export async function getWineCountries() {
  const user = await cellarReader();
  const results = await prisma.wine.findMany({
    where: { userId: user.id, country: { not: null } },
    select: { country: true },
    distinct: ['country'],
    orderBy: { country: 'asc' },
  });
  return results.flatMap((r) => (r.country ? [r.country] : []));
}

export async function getWineById(id: string) {
  const user = await cellarReader();
  return getWineForUser(user.id, id);
}

// Fără redirect() din acțiune: navigarea o face formularul. Redirect-ul dintr-o acțiune apelată din handler
// se pierdea uneori în cursa cu reîmprospătarea după revalidatePath (formularul rămânea pe „Se adaugă...”)
export async function createWine(formData: FormData) {
  const user = await cellarWriter();
  const parsed = parseWineForm(formData);
  if (parsed.error) return { error: await localizedFieldErrors(parsed.error) };
  const wine = await createWineForUser(user.id, parsed.data, { actorId: user.actorId });
  revalidatePath("/wines");
  return { success: true, id: wine.id };
}

export async function updateWine(id: string, formData: FormData) {
  const user = await cellarWriter();
  await getWineForUser(user.id, id);
  const parsed = parseWineForm(formData);
  if (parsed.error) return { error: await localizedFieldErrors(parsed.error) };
  await updateWineForUser(user.id, id, parsed.data, { actorId: user.actorId });
  revalidatePath("/wines");
  revalidatePath(`/wines/${id}`);
  return { success: true, id };
}

export async function deleteWine(id: string) {
  const user = await cellarWriter();
  await deleteWineForUser(user.id, id, { actorId: user.actorId });
  revalidatePath("/wines");
  return { success: true };
}

export async function toggleFavorite(id: string) {
  const user = await cellarWriter();
  await toggleFavoriteForUser(user.id, id, { actorId: user.actorId });
  revalidatePath("/wines");
  revalidatePath(`/wines/${id}`);
}

export async function consumeWine(id: string, quantity = 1) {
  const user = await cellarWriter();
  const result = await consumeWineForUser(user.id, id, quantity, { actorId: user.actorId });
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
  const user = await cellarReader();
  return dashboardStats(user.id);
}

// Pivniță (2.4): sumarul din antet și zonele pentru filtru, din sticlele aflate în pivniță
export async function getCellarOverview() {
  const user = await cellarReader();
  const [wines, value] = await Promise.all([
    prisma.wine.findMany({
      where: { userId: user.id, status: 'IN_CELLAR', quantity: { gt: 0 } },
      select: { type: true, quantity: true, country: true, cellarLocation: true },
    }),
    cellarValueFor(user.id),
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
export async function getHomeWines() {
  const user = await cellarReader();
  const [wines, profile, value] = await Promise.all([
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
    cellarValueFor(user.id),
  ]);
  return { wines, cellarName: profile?.cellarName ?? null, value: value.total > 0 ? value.total : null, currency: value.currency };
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

export async function updateProfile(formData: FormData) {
  const user = await getCurrentUser();
  const parsed = ProfileInputSchema.safeParse({
    name: formData.get('name')?.toString() ?? '',
    image: formData.get('image')?.toString(),
  });
  if (!parsed.success) return { error: await localizedFieldErrors(z.flattenError(parsed.error).fieldErrors) };
  const { name, image } = parsed.data;

  const previous = await prisma.user.findUnique({ where: { id: user.id }, select: { image: true } });
  await prisma.user.update({
    where: { id: user.id },
    data: { name, image, updatedAt: new Date() },
  });
  if (previous?.image && previous.image !== image) await releaseImages([previous.image]);

  revalidatePath('/profile');
  revalidatePath('/settings');
}

export async function updatePassword(formData: FormData) {
  const user = await getCurrentUser();
  const parsed = PasswordChangeSchema.safeParse({
    currentPassword: formData.get('currentPassword')?.toString(),
    newPassword: formData.get('newPassword')?.toString(),
    confirmPassword: formData.get('confirmPassword')?.toString(),
  });
  if (!parsed.success) return { error: await localizedIssue(parsed.error) };
  const { currentPassword, newPassword } = parsed.data;

  const limited = rateLimit(`password:${user.id}`, LIMITS.passwordChange);
  if (!limited.ok) return { error: await serverError('tooManyRequests', { minutes: Math.ceil(limited.retryAfter / 60) }) };

  try {
    await auth.api.changePassword({
      body: { currentPassword, newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch (error: any) {
    if (error?.body?.code === 'INVALID_PASSWORD') return { error: await serverError('wrongPassword') };
    logger.error('password change failed', { userId: user.id, code: error?.body?.code ?? null, error: serializeError(error) });
    return { error: await serverError('passwordError') };
  }

  return { success: true };
}

export async function deleteAccount() {
  const user = await getCurrentUser();

  // Imaginile se listează înainte, ca să nu rămână fișiere orfane după ștergerea contului
  const imageKeys = await listUserObjects(user.id).catch((error) => {
    logger.error('list images failed', { userId: user.id, error: serializeError(error) });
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

export async function getAdvancedStats() {
  const user = await cellarReader();
  const where = { userId: user.id };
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
    prisma.$queryRaw<{ month: Date; count: number }[]>`
      SELECT date_trunc('month', "purchaseDate") AS month, COUNT(*)::int AS count
      FROM "Wine"
      WHERE "userId" = ${user.id} AND "purchaseDate" >= ${since}
      GROUP BY 1`,
    // Prețurile pot fi în monede diferite: se convertesc în moneda utilizatorului (DATA-007)
    prisma.wine.findMany({ where: withPrice, select: { ...STATS_WINE_SELECT, currency: true } }),
    prisma.user.findUnique({ where: { id: user.id }, select: { currency: true } }),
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

export async function updateCellarName(name: string) {
  const user = await getCurrentUser();

  const parsed = CellarNameSchema.safeParse(name?.toString());
  if (!parsed.success) return { error: await localizedIssue(parsed.error) };
  const trimmed = parsed.data;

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

export async function setCollectionSharing(enabled: boolean) {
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
  const agents = await prisma.aIAgent.findMany({
    where: { userId: user.id },
    orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true, name: true, provider: true, providerType: true, baseUrl: true, model: true,
      // enabled: fără el comutatorul arăta mereu „Activ”, iar oprirea / editarea reporneau agentul
      billingType: true, capabilities: true, enabled: true,
      priority: true, timeoutMs: true, maxRetries: true, weight: true,
      lastStatus: true, lastError: true, suggestedModel: true, lastCheckedAt: true,
    },
  });
  // capabilities e Json în Prisma; interfața îl citește ca obiect de flag-uri
  return agents.map((agent) => ({ ...agent, capabilities: agent.capabilities as { imageInput?: boolean; structuredOutput?: boolean } | null }));
}

export async function saveAIAgent(input: Record<string, any>) {
  const user = await getCurrentUser();
  const parsedInput = AIAgentInputSchema.safeParse(input ?? {});
  if (!parsedInput.success) return { error: await localizedIssue(parsedInput.error) };
  input = parsedInput.data;
  const { name, provider, model } = input;
  if (!isKnownProvider(provider)) return { error: await serverError('invalidProvider') };

  const definition = getProviderDefinition(provider);
  let baseUrl = input.baseUrl || definition.baseUrl || null;
  if (provider === 'openai-compatible' && !baseUrl) return { error: await serverError('baseUrlRequired') };
  if (baseUrl && (provider === 'openai-compatible' || input.providerType === 'custom')) {
    try {
      baseUrl = await validateProviderBaseUrl(baseUrl);
    } catch (error: any) {
      return { error: error.message };
    }
  }

  const values: Record<string, any> = {
    name,
    provider,
    providerType: input.providerType || definition.type,
    baseUrl,
    model,
    billingType: input.billingType || definition.billingType || 'UNKNOWN',
    capabilities: input.capabilities || definition.capabilities || {},
    metadata: input.metadata || null,
    enabled: input.enabled !== false,
    priority: input.priority,
    timeoutMs: input.timeoutMs,
    maxRetries: input.maxRetries,
    weight: input.weight,
  };
  const apiKey = input.apiKey;

  if (input.id) {
    const existing = await prisma.aIAgent.findFirst({ where: { id: input.id, userId: user.id } });
    if (!existing) return { error: await serverError('agentNotFound') };
    if (apiKey) values.encryptedApiKey = encryptSecret(apiKey);
    await prisma.aIAgent.update({ where: { id: existing.id }, data: values });
  } else {
    if (!apiKey) return { error: await serverError('apiKeyRequired') };
    await prisma.aIAgent.create({
      // values e construit câmp cu câmp din formular, deci Prisma nu-i poate verifica forma
      data: { ...values, encryptedApiKey: encryptSecret(apiKey), userId: user.id } as any,
    });
  }
  revalidatePath('/settings');
  return { success: true };
}

export async function getAIProviderCatalog() {
  return listProviderDefinitions();
}

export async function discoverAIModels(input: Record<string, any>) {
  const user = await getCurrentUser();
  const provider = input?.provider?.toString();
  let apiKey = input?.apiKey?.toString().trim();
  if (!apiKey && input?.id) {
    const existing = await prisma.aIAgent.findFirst({ where: { id: input.id, userId: user.id } });
    if (existing) apiKey = decryptSecret(existing.encryptedApiKey);
  }
  if (!provider || !apiKey) return { status: 'ERROR', error: await serverError('providerKeyRequired') };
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
      : { status: 'UNSUPPORTED', models: [], error: await serverError('modelsUnsupported') };
  } catch (error: any) {
    return {
      status: error.providerStatus || (error.status === 401 || error.status === 403 ? 'AUTH_ERROR' : error.status === 429 ? 'RATE_LIMITED' : 'ERROR'),
      error: await serverError('modelsError'),
    };
  }
}

export async function testAIModelConfiguration(input: Record<string, any>) {
  await getCurrentUser();
  const provider = input?.provider?.toString();
  const model = input?.model?.toString().trim();
  const apiKey = input?.apiKey?.toString().trim();
  if (!provider || !model || !apiKey) return { status: 'ERROR', error: await serverError('providerModelKeyRequired') };
  try {
    const models = await listProviderModels({ provider, providerType: input.providerType, baseUrl: input.baseUrl, apiKey, timeoutMs: 20000, capabilities: input.capabilities });
    const selected = models.find((item) => item.id === model);
    if (!selected && models.length) return { status: 'MODEL_UNAVAILABLE', error: await serverError('modelNotInCatalog') };
    if (selected?.imageInput === false) return { status: 'IMAGE_UNSUPPORTED', error: await serverError('modelNoImages') };
    return { status: selected?.imageInput === true ? 'SUCCESS' : 'IMAGE_UNKNOWN', model: selected || { id: model, name: model } };
  } catch (error: any) {
    return { status: error.providerStatus || 'ERROR', error: await serverError('modelCheckFailed') };
  }
}

export async function testAIAgent(id: string) {
  const user = await getCurrentUser();
  const agent = await prisma.aIAgent.findFirst({ where: { id, userId: user.id } });
  if (!agent) return { error: await serverError('agentNotFound') };

  try {
    const models = await listProviderModels({
      ...agent,
      apiKey: decryptSecret(agent.encryptedApiKey),
    });
    const selected = models.find((model) => model.id === agent.model);
    const status = selected && ((agent.capabilities as any)?.imageInput === false || selected.imageInput === false)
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
  } catch (error: any) {
    const message = error.message || 'Provider unavailable';
    const status = error.status === 401 || error.status === 403 ? 'Invalid credentials' : error.status === 404 ? 'Model unavailable' : error.status === 429 ? 'Rate limited' : 'Provider unavailable';
    await prisma.aIAgent.update({ where: { id: agent.id }, data: { lastStatus: status, lastError: message.slice(0, 500), lastCheckedAt: new Date() } });
    return { error: message, status };
  }
}

export async function deleteAIAgent(id: string) {
  const user = await getCurrentUser();
  await prisma.aIAgent.deleteMany({ where: { id, userId: user.id } });
  revalidatePath('/settings');
  return { success: true };
}

// ─────────────────────────────────────────
// LIMBĂ (I18N)
// ─────────────────────────────────────────

export async function updateLocale(locale: string) {
  const user = await getCurrentUser();
  if (!isLocale(locale)) return { error: "Limbă necunoscută" };
  await prisma.user.update({ where: { id: user.id }, data: { locale } });
  // Cookie-ul alege limba la fiecare cerere (fără DB); contul o duce pe alte dispozitive și în emailuri
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: configuredBasePath() || "/",
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
  // Confirmarea vine deja în limba nouă: clientul o arată imediat, fără să aștepte re-randarea paginii
  const t = await getTranslations({ locale, namespace: 'settings.language' });
  return { success: true, locale, message: t('saved') };
}

// ─────────────────────────────────────────
// TEMĂ (DESIGN-011)
// ─────────────────────────────────────────

export async function updateTheme(theme: string) {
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

// ─────────────────────────────────────────
// CONSUM AI (AI-013)
// ─────────────────────────────────────────

// Rezumat pe ultimele 6 luni: per lună și per agent pentru utilizator; adminul vede și totalul platformei
export async function getAIUsageSummary() {
  const user = await getCurrentUser();
  const since = new Date(new Date().getFullYear(), new Date().getMonth() - 5, 1);

  const [byMonth, byAgent, agents, platform] = await Promise.all([
    prisma.$queryRaw<any[]>`
      SELECT date_trunc('month', "createdAt") AS month,
             COUNT(*)::int AS calls,
             COALESCE(SUM("inputTokens"), 0)::int AS "inputTokens",
             COALESCE(SUM("outputTokens"), 0)::int AS "outputTokens",
             SUM("costUsd")::float8 AS "costUsd",
             COUNT(*) FILTER (WHERE NOT "success")::int AS failures
      FROM "ai_usage" WHERE "userId" = ${user.id} AND "createdAt" >= ${since}
      GROUP BY 1 ORDER BY 1 DESC`,
    prisma.aIUsage.groupBy({
      by: ['agentId', 'provider'],
      where: { userId: user.id, createdAt: { gte: since } },
      _count: { _all: true },
      _sum: { inputTokens: true, outputTokens: true, costUsd: true },
      _avg: { latencyMs: true },
    }),
    prisma.aIAgent.findMany({ where: { userId: user.id }, select: { id: true, name: true } }),
    user.role === 'ADMIN'
      ? prisma.$queryRaw<{ month: Date; users: number; calls: number; costUsd: number | null }[]>`
          SELECT date_trunc('month', "createdAt") AS month, COUNT(DISTINCT "userId")::int AS users,
                 COUNT(*)::int AS calls, SUM("costUsd")::float8 AS "costUsd"
          FROM "ai_usage" WHERE "createdAt" >= ${since} GROUP BY 1 ORDER BY 1 DESC`
      : Promise.resolve(null),
  ]);

  const agentNames = new Map(agents.map((agent) => [agent.id, agent.name]));
  // AI-012: cota lunară pe cheile platformei (doar dacă platforma are chei configurate)
  const role = (await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } }))?.role;
  const quotas = platformAgents().length
    ? await Promise.all((['scan', 'text'] as QuotaKind[]).map(async (kind) => ({
        kind,
        used: await platformRequestsThisMonth(user.id, kind, monthStart()),
        limit: quotaFor({ role }, kind),
      })))
    : null;
  return {
    byMonth: byMonth.map((row) => ({ ...row, month: new Date(row.month).toISOString().slice(0, 7) })),
    byAgent: byAgent.map((row) => ({
      agentId: row.agentId,
      name: (row.agentId ? agentNames.get(row.agentId) : undefined) ?? `${row.provider} (șters)`,
      provider: row.provider,
      calls: row._count._all,
      inputTokens: row._sum.inputTokens ?? 0,
      outputTokens: row._sum.outputTokens ?? 0,
      costUsd: row._sum.costUsd,
      avgLatencyMs: row._avg.latencyMs == null ? null : Math.round(row._avg.latencyMs),
    })).sort((a, b) => b.calls - a.calls),
    platform: platform?.map((row) => ({ ...row, month: new Date(row.month).toISOString().slice(0, 7) })) ?? null,
    quotas: quotas?.map((q) => ({ ...q, limit: Number.isFinite(q.limit) ? q.limit : null })) ?? null,
  };
}

// ─────────────────────────────────────────
// IMPORT CSV (INT-001 / INT-002)
// ─────────────────────────────────────────

const IMPORT_MAX_ROWS = 1000;

// Cheile de duplicat ale colecției, pentru preview-ul din client
export async function getImportDuplicateKeys() {
  const user = await cellarReader();
  const wines = await prisma.wine.findMany({ where: { userId: user.id }, select: { name: true, producer: true, vintage: true } });
  return wines.map(duplicateKey);
}

// Primește vinurile mapate în client; le revalidează, normalizează și sare peste duplicate
export async function importWines(rows: unknown[], { source = 'csv' } = {}) {
  const user = await cellarWriter();
  if (!Array.isArray(rows) || !rows.length) return { error: await serverError('nothingToImport') };
  if (rows.length > IMPORT_MAX_ROWS) return { error: await serverError('importMax', { max: IMPORT_MAX_ROWS }) };

  const [existing, existingLocations] = await Promise.all([getImportDuplicateKeys(), userLocations(user.id)]);
  const seen = new Set(existing);
  const valid: ReturnType<typeof normalizeWineData>[] = [];
  const skipped: { index: number; reason: string }[] = [];
  rows.forEach((row, index) => {
    const parsed = WineInputSchema.safeParse(row);
    if (!parsed.success) return skipped.push({ index, reason: firstIssueMessage(parsed.error) });
    const key = duplicateKey(parsed.data);
    if (seen.has(key)) return skipped.push({ index, reason: 'duplicat' });
    seen.add(key);
    valid.push(normalizeWineData({ ...parsed.data, drinkFrom: parsed.data.drinkFrom ?? null, drinkUntil: parsed.data.drinkUntil ?? null }, { existingLocations }));
  });

  if (valid.length) {
    await prisma.$transaction(async (tx) => {
      const created = await tx.wine.createManyAndReturn({
        data: valid.map((wine) => ({ ...wine, userId: user.id })),
        select: { id: true, userId: true, name: true, quantity: true, estimatedValue: true, currency: true, purchaseDate: true, purchasePrice: true, cellarLocation: true },
      });
      // Fiecare vin importat primește lotul lui de cumpărare (#30)
      const lots = created.flatMap((wine) => {
        const { create } = reconcileLots([], wine);
        return create ? [{ wineId: wine.id, userId: user.id, ...create }] : [];
      });
      if (lots.length) await tx.wineLot.createMany({ data: lots });
      const valued = created.flatMap((wine) => (wine.estimatedValue != null ? [{ ...wine, estimatedValue: wine.estimatedValue }] : []));
      if (valued.length) {
        await tx.wineValuation.createMany({
          data: valued.map((wine) => ({ wineId: wine.id, userId: user.id, value: wine.estimatedValue, currency: wine.currency, source: 'import' })),
        });
      }
      await tx.wineLog.createMany({
        data: created.map((wine) => ({
          wineId: wine.id,
          userId: user.id,
          actorId: user.actorId,
          action: 'ADDED',
          details: { name: wine.name, quantity: wine.quantity, source: `import:${source}` },
        })),
      });
    });
    revalidatePath('/wines');
    revalidatePath('/dashboard');
  }

  return { success: true, imported: valid.length, skipped };
}

// ─────────────────────────────────────────
// „CE GĂTESC CU EL?” (HOME-003)
// ─────────────────────────────────────────

const PAIRING_LIMIT = { limit: 20, windowMs: 10 * 60 * 1000 };

// Agenții pentru un răspuns text: proprii, altfel ai platformei în limita cotei (AI-012)
type ResolvedAgents =
  | { agents: AgentConfig[]; source?: string; error?: undefined; message?: undefined }
  | { agents?: undefined; source?: undefined; error: 'NO_AGENTS' | 'QUOTA_EXCEEDED'; message: string };

async function resolveAgents(userId: string, kind: QuotaKind = 'text'): Promise<ResolvedAgents> {
  const agents = (await prisma.aIAgent.findMany({ where: { userId, enabled: true } })).flatMap((agent) => {
    try {
      return [{ ...agent, apiKey: decryptSecret(agent.encryptedApiKey) }];
    } catch {
      return [];
    }
  });
  const platform = platformAgents();
  const quota = quotaFor(await prisma.user.findUnique({ where: { id: userId }, select: { role: true } }), kind);
  const used = agents.length || !platform.length ? 0 : await platformRequestsThisMonth(userId, kind, monthStart());
  const choice = chooseAgents<AgentConfig>({ ownAgents: agents, platform, used, quota });
  if (!choice.error) return { agents: choice.agents ?? [], source: choice.source };
  return { error: choice.error, message: await serverError(choice.error === 'QUOTA_EXCEEDED' ? 'quotaExceeded' : 'noAgents', { quota }) };
}

// Limba în care răspunde AI-ul: limba interfeței (cookie-ul dispozitivului, apoi limba browserului)
async function aiLanguage() {
  return localeFromRequestHeaders(await headers());
}

// Răspunsul din cache dacă identitatea vinului nu s-a schimbat; altfel (sau la refresh) îl generează cu agenții AI
export async function getWinePairing(wineId: string, { refresh = false } = {}) {
  const user = await cellarReader();
  const wine = await prisma.wine.findFirst({ where: { id: wineId, userId: user.id } });
  if (!wine) return { error: await serverError('wineNotFound') };

  const language = await aiLanguage();
  const key = pairingKey(wine, language);
  if (!refresh && wine.pairing && wine.pairingKey === key) return { pairing: wine.pairing, cached: true };

  const limited = rateLimit(`pairing:${user.actorId}`, PAIRING_LIMIT);
  if (!limited.ok) return { error: await serverError('tooManyRequests', { minutes: Math.ceil(limited.retryAfter / 60) }) };

  const choice = await resolveAgents(user.actorId);
  if (choice.error) return { error: choice.message };

  const requestId = randomBytes(8).toString('hex');
  const log = logger.child({ requestId, userId: user.actorId, wineId });
  try {
    const { result, usage, provider } = await generateWithAgents(choice.agents, pairingPrompt(wine, language), normalizePairing, { operation: 'pairing' });
    await recordAIUsage(user.actorId, requestId, usage, log);
    const pairing = { ...result, provider, generatedAt: new Date().toISOString() };
    await prisma.wine.update({ where: { id: wine.id }, data: { pairing, pairingKey: key } });
    log.info('pairing generated', { provider });
    return { pairing, cached: false };
  } catch (error: any) {
    await recordAIUsage(user.actorId, requestId, error.usage, log);
    log.warn('pairing failed', { error: serializeError(error) });
    return { error: await serverError('pairingFailed') };
  }
}

// ─────────────────────────────────────────
// FILTRE SALVATE (CELLAR-009)
// ─────────────────────────────────────────

const FILTER_KEYS = ['search', 'type', 'status', 'country', 'zone', 'sort', 'vintageMin', 'vintageMax', 'ratingMin', 'priceMax', 'isFavorite'];

export async function getSavedFilters() {
  const user = await getCurrentUser();
  return prisma.savedFilter.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'asc' }, select: { id: true, name: true, params: true } });
}

export async function saveFilter(name: string, params: Record<string, unknown>) {
  const user = await getCurrentUser();
  const label = name?.toString().trim().slice(0, 40);
  if (!label) return { error: await serverError('filterName') };
  const clean = Object.fromEntries(FILTER_KEYS.filter((key) => params?.[key]).map((key) => [key, String(params[key]).slice(0, 200)]));
  if (!Object.keys(clean).length) return { error: await serverError('noActiveFilter') };
  if ((await prisma.savedFilter.count({ where: { userId: user.id } })) >= 20) return { error: await serverError('filtersMax') };
  const saved = await prisma.savedFilter.upsert({
    where: { userId_name: { userId: user.id, name: label } },
    create: { userId: user.id, name: label, params: clean },
    update: { params: clean },
    select: { id: true, name: true, params: true },
  });
  revalidatePath('/wines');
  return { success: true, filter: saved };
}

export async function deleteSavedFilter(id: string) {
  const user = await getCurrentUser();
  await prisma.savedFilter.deleteMany({ where: { id, userId: user.id } });
  revalidatePath('/wines');
  return { success: true };
}

// ─────────────────────────────────────────
// VINERYS WRAPPED (SOCIAL-001)
// ─────────────────────────────────────────

const WRAPPED_WINE_SELECT = {
  id: true, name: true, producer: true, country: true, type: true, grapeVarieties: true,
  rating: true, isFavorite: true, purchasePrice: true, estimatedValue: true, currency: true,
};

export async function getWrapped(year = new Date().getFullYear()) {
  const user = await cellarReader();
  const target = Number.parseInt(String(year), 10) || new Date().getFullYear();
  const from = new Date(target, 0, 1);
  const to = new Date(target + 1, 0, 1);

  const [logs, consumedWithoutLog, cellar] = await Promise.all([
    prisma.wineLog.findMany({
      where: { userId: user.id, action: 'CONSUMED', createdAt: { gte: from, lt: to } },
      select: { createdAt: true, details: true, wine: { select: WRAPPED_WINE_SELECT } },
    }),
    // Istoricul vechi (dinainte de wine_log): vinurile consumate au doar consumptionDate
    prisma.wine.findMany({
      where: { userId: user.id, status: 'CONSUMED', consumptionDate: { gte: from, lt: to }, wineLogs: { none: { action: 'CONSUMED' } } },
      select: { ...WRAPPED_WINE_SELECT, consumptionDate: true },
    }),
    prisma.wine.findMany({ where: { userId: user.id, status: 'IN_CELLAR' }, select: { quantity: true, estimatedValue: true } }),
  ]);

  // Prețurile în moneda utilizatorului (DATA-007)
  const stats = await dashboardStats(user.id);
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

// ─────────────────────────────────────────
// „CUMPĂRĂ DIN NOU” (INT-003)
// ─────────────────────────────────────────

// Readuce în pivniță un vin terminat (aceeași fișă, sticle noi), cu istoric ADDED { restock: true }
export async function restockWine(id: string, input: Record<string, any> = {}) {
  const user = await cellarWriter();
  const quantity = Number.parseInt(input.quantity, 10);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) return { error: await serverError('invalidQuantity') };
  const price = input.purchasePrice === '' || input.purchasePrice == null ? null : Number(input.purchasePrice);
  if (price != null && (!Number.isFinite(price) || price < 0)) return { error: await serverError('invalidPrice') };

  const wine = await prisma.wine.findFirst({ where: { id, userId: user.id } });
  if (!wine) return { error: await serverError('wineNotFound') };

  const source = input.source?.toString().trim().slice(0, 120) || null;
  // Recumpărarea e un lot nou (#30): prețul, data și locul lui, fără să atingă loturile vechi
  await prisma.$transaction(async (tx) => {
    await addWineLot(tx, { wineId: id, userId: user.id, quantity, purchasePrice: price, currency: wine.currency, source, cellarLocation: wine.cellarLocation });
    await tx.wine.update({
      where: { id },
      data: {
        quantity: { increment: quantity },
        status: 'IN_CELLAR',
        consumptionDate: null,
        purchaseDate: new Date(),
        ...(price != null && { purchasePrice: price }),
      },
    });
    await tx.wineLog.create({
      data: { wineId: id, userId: user.id, actorId: user.actorId, action: 'ADDED', details: { restock: true, quantity, purchasePrice: price, source } },
    });
  });

  revalidatePath('/wines');
  revalidatePath(`/wines/${id}`);
  revalidatePath('/dashboard');
  return { success: true };
}

// ─────────────────────────────────────────
// DEGUSTĂRI (DATA-003 / CELLAR-003)
// ─────────────────────────────────────────

export async function getTastings({ wineId, limit = 100 }: { wineId?: string; limit?: number } = {}) {
  const user = await cellarReader();
  return listTastings(user.id, { wineId, limit });
}

export async function createTasting(input: Record<string, any>) {
  const user = await cellarWriter();
  const result = await createTastingForUser(user.id, input, { actorId: user.actorId });
  if (result.error) return { ...result, error: await localizedFieldErrors(result.error) };
  if (result.success) {
    revalidatePath(`/wines/${result.tasting.wineId}`);
    revalidatePath('/tastings');
  }
  return result;
}

export async function updateTasting(id: string, input: Record<string, any>) {
  const user = await cellarWriter();
  const existing = await prisma.tasting.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { error: await serverError('tastingNotFound') };
  const parsed = tastingData({ ...input, wineId: existing.wineId ?? input?.wineId });
  if (parsed.error) return { error: await localizedFieldErrors(parsed.error) };
  const { wineId, ...data } = parsed.data;

  const tasting = await prisma.$transaction(async (tx) => {
    const updated = await tx.tasting.update({ where: { id }, data });
    await syncWineRating(tx, existing.wineId);
    return updated;
  });
  await releaseImages(existing.photoUrls.filter((url) => !tasting.photoUrls.includes(url)));

  revalidatePath(`/wines/${wineId}`);
  revalidatePath('/tastings');
  return { success: true, tasting };
}

export async function deleteTasting(id: string) {
  const user = await cellarWriter();
  const existing = await prisma.tasting.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { error: await serverError('tastingNotFound') };
  await prisma.$transaction(async (tx) => {
    await tx.tasting.delete({ where: { id } });
    await syncWineRating(tx, existing.wineId);
  });
  await releaseImages(existing.photoUrls);
  if (existing.wineId) revalidatePath(`/wines/${existing.wineId}`);
  revalidatePath('/tastings');
  return { success: true };
}

// ─────────────────────────────────────────
// „CUM A FOST?” (HOME-005)
// ─────────────────────────────────────────

export async function getFollowUps({ wineId, minAgeHours = 12 }: { wineId?: string; minAgeHours?: number } = {}) {
  const user = await cellarReader();
  const since = new Date(Date.now() - 7 * 86_400_000);
  const [logs, tastings] = await Promise.all([
    prisma.wineLog.findMany({
      where: { userId: user.id, action: 'CONSUMED', createdAt: { gte: since }, wineId: wineId ?? { not: null } },
      select: { wineId: true, createdAt: true, wine: { select: { name: true } } },
    }),
    prisma.tasting.findMany({ where: { userId: user.id, tastedAt: { gte: new Date(since.getTime() - 86_400_000) } }, select: { wineId: true, tastedAt: true } }),
  ]);
  return pendingFollowUps(
    logs.map((log) => ({ wineId: log.wineId, at: log.createdAt, wineName: log.wine?.name ?? '' })),
    tastings,
    { minAgeHours },
  );
}

// ─────────────────────────────────────────
// BADGE-URI (SOCIAL-005)
// ─────────────────────────────────────────

export async function getBadges() {
  const user = await cellarReader();
  const [counts] = await prisma.$queryRaw<any[]>`
    SELECT
      (SELECT COUNT(DISTINCT country)::int FROM "Wine" WHERE "userId" = ${user.id} AND country IS NOT NULL) AS countries,
      (SELECT COUNT(DISTINCT lower(g))::int FROM "Wine", unnest("grapeVarieties") AS g WHERE "userId" = ${user.id}) AS varieties,
      (SELECT COUNT(*)::int FROM "tasting" WHERE "userId" = ${user.id}) AS tastings,
      (SELECT COALESCE(SUM(quantity), 0)::int FROM "Wine" WHERE "userId" = ${user.id} AND status = 'IN_CELLAR') AS "bottlesInCellar",
      (SELECT COUNT(DISTINCT lower(region))::int FROM "Wine" WHERE "userId" = ${user.id} AND country IN ('România', 'Romania') AND region IS NOT NULL) AS "romanianRegions",
      (SELECT COUNT(*)::int FROM "wine_log" WHERE "userId" = ${user.id} AND action = 'SCAN_AI') AS scans`;
  // Sticle consumate: din istoric + vinurile consumate înainte de wine_log (o sticlă fiecare)
  const [consumed] = await prisma.$queryRaw<any[]>`
    SELECT
      COALESCE((SELECT SUM(COALESCE(("details"->>'quantityConsumed')::int, 1)) FROM "wine_log" WHERE "userId" = ${user.id} AND action = 'CONSUMED'), 0)::int AS logged,
      (SELECT COUNT(*)::int FROM "Wine" w WHERE w."userId" = ${user.id} AND w.status = 'CONSUMED'
        AND NOT EXISTS (SELECT 1 FROM "wine_log" l WHERE l."wineId" = w.id AND l.action = 'CONSUMED')) AS legacy,
      COALESCE((SELECT SUM(COALESCE((l."details"->>'quantityConsumed')::int, 1)) FROM "wine_log" l JOIN "Wine" w ON w.id = l."wineId"
        WHERE l."userId" = ${user.id} AND l.action = 'CONSUMED'
          AND w."drinkFrom" <= EXTRACT(YEAR FROM l."createdAt") AND w."drinkUntil" >= EXTRACT(YEAR FROM l."createdAt")), 0)::int AS "inWindow"`;
  const badges = evaluateBadges({ ...counts, bottlesConsumed: consumed.logged + consumed.legacy, openedInWindow: consumed.inWindow });
  return { badges, challenge: nextChallenge(badges) };
}

// ─────────────────────────────────────────
// PLANIFICATOR DE CONSUM (CELLAR-006)
// ─────────────────────────────────────────

export async function getConsumptionPlan({ horizon = 10 } = {}) {
  const user = await cellarReader();
  const wines = await prisma.wine.findMany({
    where: { userId: user.id, status: 'IN_CELLAR', quantity: { gt: 0 } },
    select: { id: true, name: true, producer: true, vintage: true, type: true, quantity: true, status: true, drinkFrom: true, drinkUntil: true, agingPotential: true },
  });
  return buildPlan(wines, { horizon: Math.min(Math.max(Number(horizon) || 10, 3), 25) });
}

// ─────────────────────────────────────────
// MONEDĂ (DATA-007)
// ─────────────────────────────────────────

export async function updateCurrency(currency: string) {
  const user = await getCurrentUser();
  if (!isCurrency(currency)) return { error: await serverError('unknownCurrency') };
  await prisma.user.update({ where: { id: user.id }, data: { currency } });
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function getUserCurrency() {
  const user = await getCurrentUser();
  return (await prisma.user.findUnique({ where: { id: user.id }, select: { currency: true } }))?.currency ?? DEFAULT_CURRENCY;
}

// ─────────────────────────────────────────
// PROFIL DE GUST (AI-011)
// ─────────────────────────────────────────

export async function getTasteProfile() {
  const user = await cellarReader();
  return tasteProfileFor(user.id);
}

export async function getSimilarWines(wineId: string) {
  const user = await cellarReader();
  return similarInCellar(user.id, wineId);
}

// ─────────────────────────────────────────
// „CE GĂTESC AZI?” — MÂNCARE → VIN (HOME-004)
// ─────────────────────────────────────────

export async function suggestWinesForDish(dish: string) {
  const user = await cellarReader();
  const text = dish?.toString().trim().slice(0, 200);
  if (!text || text.length < 3) return { error: await serverError('dishRequired') };
  const limited = rateLimit(`dish:${user.actorId}`, PAIRING_LIMIT);
  if (!limited.ok) return { error: await serverError('tooManyRequests', { minutes: Math.ceil(limited.retryAfter / 60) }) };

  const { profile } = await tasteProfileFor(user.id, { recommendations: 0 });
  const taste = (wine: Parameters<typeof predictPreference>[0]) => (profile.evidence ? predictPreference(wine, profile).score : 0.5);
  const wines = await prisma.wine.findMany({ where: { userId: user.id, status: 'IN_CELLAR', quantity: { gt: 0 } } });
  if (!wines.length) return { error: await serverError('emptyCellar') };

  const candidates = pairingCandidates(wines);
  const language = await aiLanguage();
  const choice = await resolveAgents(user.actorId);
  if (!choice.error) {
    const requestId = randomBytes(8).toString('hex');
    const log = logger.child({ requestId, userId: user.actorId });
    try {
      const { result, usage } = await generateWithAgents(
        choice.agents,
        foodToWinePrompt(text, candidates, language),
        (raw) => normalizeFoodPicks(raw, candidates.map((c) => c.id)),
        { operation: 'pairing' },
      );
      await recordAIUsage(user.actorId, requestId, usage, log);
      return { source: 'ai', dish: text, results: rankPicks(result.picks, wines, { taste }) };
    } catch (error: any) {
      await recordAIUsage(user.actorId, requestId, error.usage, log);
      log.warn('dish pairing AI failed, using saved pairings', { error: serializeError(error) });
    }
  }
  // Fără AI (sau AI indisponibil): asocierile salvate pe fiecare vin
  const picks = wines.map((wine) => ({ id: wine.id, ...heuristicMatch(text, wine, language) }));
  return { source: 'saved', dish: text, results: rankPicks(picks, wines, { taste }), aiUnavailable: choice.error ? choice.message : null };
}

// AI-003: poza farfuriei → felul de mâncare (agent cu imagini, cota de scanări); vinurile vin apoi din suggestWinesForDish
const DISH_PHOTO_MAX = 2_000_000; // base64; clientul micșorează poza la ~1024 px
const RECEIPT_PDF_MAX = 4_200_000; // base64 ≈ 3 MB de PDF (limita acțiunilor e 5 MB, next.config.mjs)

export async function identifyDishFromPhoto(imageBase64: string, mimeType = 'image/jpeg') {
  const user = await getCurrentUser();
  if (typeof imageBase64 !== 'string' || imageBase64.length < 100 || !/^image\/(jpeg|png|webp)$/.test(mimeType)) return { error: await serverError('invalidImage') };
  if (imageBase64.length > DISH_PHOTO_MAX) return { error: await serverError('photoTooLarge') };
  const limited = rateLimit(`dish-photo:${user.id}`, PAIRING_LIMIT);
  if (!limited.ok) return { error: await serverError('tooManyRequests', { minutes: Math.ceil(limited.retryAfter / 60) }) };

  const choice = await resolveAgents(user.id, 'scan');
  if (choice.error) return { error: choice.error === 'QUOTA_EXCEEDED' ? choice.message : await serverError('dishPhotoNeedsAgent') };
  const requestId = randomBytes(8).toString('hex');
  const log = logger.child({ requestId, userId: user.id });
  try {
    const { result, usage } = await generateWithAgents(choice.agents, dishFromPhotoPrompt(await aiLanguage()), normalizeDish, { operation: 'dish_photo', image: { base64: imageBase64, mimeType } });
    await recordAIUsage(user.id, requestId, usage, log);
    return result;
  } catch (error: any) {
    await recordAIUsage(user.id, requestId, error.usage, log);
    log.warn('dish photo failed', { error: serializeError(error) });
    return { error: await serverError(error.providerStatus === 'NOT_FOOD' ? 'notFood' : 'dishPhotoFailed') };
  }
}

// ─────────────────────────────────────────
// BON / RAFT (4.7): mai multe vinuri dintr-o poză
// ─────────────────────────────────────────

// Poza bonului sau a sticlelor → vinurile găsite, fiecare cu vinul din pivniță care pare același (pentru un lot nou)
export async function scanReceipt(imageBase64: string, mimeType = 'image/jpeg') {
  const user = await cellarWriter();
  // Poză (micșorată în browser) sau factură PDF (4.7), trimisă ca atare
  const pdf = mimeType === 'application/pdf';
  if (typeof imageBase64 !== 'string' || imageBase64.length < 100 || !(pdf || /^image\/(jpeg|png|webp)$/.test(mimeType))) return { error: await serverError('invalidImage') };
  if (imageBase64.length > (pdf ? RECEIPT_PDF_MAX : DISH_PHOTO_MAX)) return { error: await serverError(pdf ? 'pdfTooLarge' : 'photoTooLarge') };
  const limited = rateLimit(`receipt:${user.actorId}`, PAIRING_LIMIT);
  if (!limited.ok) return { error: await serverError('tooManyRequests', { minutes: Math.ceil(limited.retryAfter / 60) }) };

  const choice = await resolveAgents(user.actorId, 'scan');
  if (choice.error) return { error: choice.error === 'QUOTA_EXCEEDED' ? choice.message : await serverError('receiptNeedsAgent') };
  const requestId = randomBytes(8).toString('hex');
  const log = logger.child({ requestId, userId: user.actorId });
  try {
    const { result, usage } = await generateWithAgents(choice.agents, receiptPrompt(await aiLanguage()), (raw) => normalizeReceipt(raw), { operation: 'receipt', image: { base64: imageBase64, mimeType } });
    await recordAIUsage(user.actorId, requestId, usage, log);
    const wines = await prisma.wine.findMany({ where: { userId: user.id }, select: { id: true, name: true, vintage: true } });
    return { ...result, items: result.items.map((item: Receipt['items'][number]) => ({ ...item, match: matchCellarWine(item, wines) })) };
  } catch (error: any) {
    await recordAIUsage(user.actorId, requestId, error.usage, log);
    log.warn('receipt scan failed', { error: serializeError(error) });
    const key = ({ NO_WINES: 'noWines', PDF_UNSUPPORTED: 'pdfUnsupported' } as Record<string, string>)[error.providerStatus] ?? 'receiptFailed';
    return { error: await serverError(key) };
  }
}

// Vinurile bifate: cele existente primesc un lot nou (magazinul ca proveniență), cele noi se creează cu lotul lor
export async function addReceiptItems({ items, store = null, date = null, currency = null }: { items?: any[]; store?: string | null; date?: string | null; currency?: string | null } = {}) {
  const user = await cellarWriter();
  const chosen = (Array.isArray(items) ? items : []).slice(0, RECEIPT_MAX_ITEMS);
  if (!chosen.length) return { error: await serverError('nothingSelected') };
  const purchaseDate = date && !Number.isNaN(Date.parse(date)) ? new Date(date) : new Date();
  const source = store?.toString().trim().slice(0, 120) || null;
  // Moneda de pe bon; dacă lipsește, moneda preferată a celui care adaugă
  const lotCurrency = isCurrency(currency) ? currency : (await prisma.user.findUnique({ where: { id: user.actorId }, select: { currency: true } }))?.currency ?? DEFAULT_CURRENCY;
  let added = 0;
  let restocked = 0;
  for (const item of chosen) {
    const quantity = Math.min(Math.max(Number.parseInt(item.quantity, 10) || 1, 1), 120);
    const price = Number(item.unitPrice) > 0 ? Number(item.unitPrice) : null;
    const existing = item.wineId ? await prisma.wine.findFirst({ where: { id: item.wineId, userId: user.id } }) : null;
    if (existing) {
      await prisma.$transaction(async (tx) => {
        await addWineLot(tx, { wineId: existing.id, userId: user.id, quantity, purchasePrice: price, purchaseDate, currency: lotCurrency, source, cellarLocation: existing.cellarLocation });
        await tx.wine.update({ where: { id: existing.id }, data: { quantity: { increment: quantity }, status: 'IN_CELLAR', consumptionDate: null, purchaseDate, ...(price != null && { purchasePrice: price, currency: lotCurrency }) } });
        await tx.wineLog.create({ data: { wineId: existing.id, userId: user.id, actorId: user.actorId, action: 'ADDED', details: { restock: true, quantity, purchasePrice: price, source, via: 'receipt' } } });
      });
      restocked += 1;
      continue;
    }
    const parsed = WineInputSchema.safeParse({
      name: item.name, producer: item.producer || undefined, vintage: item.vintage || undefined, type: item.type,
      quantity, purchasePrice: price ?? undefined, purchaseDate, currency: lotCurrency,
    });
    if (!parsed.success) continue;
    const wine = await createWineForUser(user.id, parsed.data, { actorId: user.actorId });
    if (source) await prisma.wineLot.updateMany({ where: { wineId: wine.id }, data: { source } });
    added += 1;
  }
  revalidatePath('/wines');
  revalidatePath('/dashboard');
  return { success: true, added, restocked };
}

// ─────────────────────────────────────────
// ADĂUGARE VOCALĂ (AI-007)
// ─────────────────────────────────────────

// Fraza dictată → câmpuri de vin; AI dacă există agenți (cu euristica drept completare), altfel doar euristica
export async function parseWineText(input: string) {
  const user = await getCurrentUser();
  const text = input?.toString().trim().slice(0, 300);
  if (!text || text.length < 3) return { error: await serverError('purchaseRequired') };
  const limited = rateLimit(`voice:${user.id}`, PAIRING_LIMIT);
  if (!limited.ok) return { error: await serverError('tooManyRequests', { minutes: Math.ceil(limited.retryAfter / 60) }) };

  const heuristic = parseWineSpeech(text);
  const choice = await resolveAgents(user.id);
  if (!choice.error) {
    const requestId = randomBytes(8).toString('hex');
    const log = logger.child({ requestId, userId: user.id });
    try {
      const { result, usage } = await generateWithAgents(choice.agents, voicePrompt(text), (raw) => mergeVoiceResult(raw, heuristic), { operation: 'voice' });
      await recordAIUsage(user.id, requestId, usage, log);
      return { source: 'ai', text, wine: result };
    } catch (error: any) {
      await recordAIUsage(user.id, requestId, error.usage, log);
      log.warn('voice parse AI failed, using heuristic', { error: serializeError(error) });
    }
  }
  if (!heuristic.name) return { error: await serverError('wineNameUnclear') };
  return { source: 'heuristic', text, wine: heuristic };
}

// Salvează vinul confirmat din previzualizare
export async function quickAddWine(data: Record<string, any>) {
  const user = await cellarWriter();
  const parsed = WineInputSchema.safeParse({ ...data, currency: isCurrency(data?.currency) ? data.currency : undefined });
  if (!parsed.success) return { error: await localizedIssue(parsed.error) };
  const wine = await createWineForUser(user.id, parsed.data, { actorId: user.actorId });
  revalidatePath('/wines');
  return { id: wine.id, name: wine.name };
}

// Adăugare camera-first (DESIGN-007, #95): vinul scanat există deja? + zonele pentru „Unde o pui?”
export async function prepareScanAdd(data: Record<string, any>) {
  const user = await cellarWriter();
  const [wines, zones] = await Promise.all([
    prisma.wine.findMany({
      where: { userId: user.id },
      select: { id: true, name: true, producer: true, vintage: true, quantity: true, cellarLocation: true, status: true },
      orderBy: { updatedAt: 'desc' },
    }),
    userLocations(user.id),
  ]);
  const key = data?.name ? duplicateKey({ name: data.name, producer: data.producer, vintage: Number.parseInt(data.vintage, 10) || null }) : null;
  const existing = key ? wines.find((wine) => duplicateKey(wine) === key) ?? null : null;
  return { existing, zones };
}

// ─────────────────────────────────────────
// SOMMELIER CONVERSAȚIONAL (AI-001)
// ─────────────────────────────────────────

const SommelierMessages = z.array(z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(1000),
})).min(1).max(20);

export async function askSommelier(messages: unknown) {
  const user = await cellarReader();
  const parsed = SommelierMessages.safeParse(messages);
  if (!parsed.success || parsed.data.at(-1)?.role !== 'user') return { error: await serverError('invalidMessage') };
  const limited = rateLimit(`sommelier:${user.actorId}`, PAIRING_LIMIT);
  if (!limited.ok) return { error: await serverError('tooManyRequests', { minutes: Math.ceil(limited.retryAfter / 60) }) };

  const choice = await resolveAgents(user.actorId);
  if (choice.error) return { error: choice.message };

  const requestId = randomBytes(8).toString('hex');
  const log = logger.child({ requestId, userId: user.actorId });
  try {
    const result = await runSommelier({
      messages: parsed.data,
      language: await aiLanguage(),
      generate: (prompt: string) => generateWithAgents(choice.agents, prompt, parseSommelierReply, { operation: 'sommelier' }),
      runTool: (name: string, args: unknown) => runTool(user.id, name, args),
    });
    await recordAIUsage(user.actorId, requestId, result.usage, log);
    log.info('sommelier answered', { tools: result.tools, wines: result.wines.length });
    return { answer: result.answer, wines: result.wines, tools: result.tools };
  } catch (error: any) {
    await recordAIUsage(user.actorId, requestId, error.usage, log);
    log.warn('sommelier failed', { error: serializeError(error) });
    return { error: await serverError('sommelierFailed') };
  }
}

// ─────────────────────────────────────────
// VALOARE ȘI ROI (CELLAR-008)
// ─────────────────────────────────────────

export async function getValueReport() {
  const user = await cellarReader();
  return valueReportFor(user.id);
}

// Loturile de cumpărare ale unui vin (#30), cel mai nou primul
export async function getWineLots(wineId: string) {
  const user = await cellarReader();
  return lotsForWine(user.id, wineId);
}

export async function getWineValuations(wineId: string) {
  const user = await cellarReader();
  return prisma.wineValuation.findMany({ where: { wineId, userId: user.id }, orderBy: { recordedAt: 'asc' }, select: { value: true, currency: true, recordedAt: true, source: true } });
}

// ─────────────────────────────────────────
// LISTE DE VINURI (SOCIAL-003)
// ─────────────────────────────────────────

export async function getLists() {
  const user = await getCurrentUser();
  const lists = await listsFor(user.id);
  // Proprietarul unei liste de cadouri nu vede cine a rezervat (ar strica surpriza)
  return lists.map((list) => ({
    ...list,
    shareUrl: listShareUrlFor(list.shareId),
    items: list.items.map(({ reservedBy, ...item }) => ({ ...item, reserved: Boolean(item.reservedAt) })),
  }));
}

export async function saveList(input: Record<string, any>, listId: string | null = null) {
  const user = await getCurrentUser();
  const parsed = ListInputSchema.safeParse(input ?? {});
  if (!parsed.success) return { error: await localizedIssue(parsed.error) };
  const list = listId ? await updateList(user.id, listId, parsed.data) : await createList(user.id, parsed.data);
  revalidatePath('/lists');
  return { success: true, list: { ...list, shareUrl: listShareUrlFor(list.shareId) } };
}

export async function removeList(listId: string) {
  const user = await getCurrentUser();
  await deleteList(user.id, listId);
  revalidatePath('/lists');
  return { success: true };
}

export async function addToList(listId: string, input: Record<string, any>): Promise<{ error?: string; success?: boolean; item?: any }> {
  const user = await getCurrentUser();
  const parsed = ListItemInputSchema.safeParse(input ?? {});
  if (!parsed.success) return { error: await localizedIssue(parsed.error) };
  const { reservedBy, ...item } = await addItem(user.id, listId, parsed.data);
  revalidatePath('/lists');
  return { success: true, item: { ...item, reserved: Boolean(reservedBy) } };
}

export async function removeFromList(itemId: string) {
  const user = await getCurrentUser();
  await removeItem(user.id, itemId);
  revalidatePath('/lists');
  return { success: true };
}

export async function toggleListItemPurchased(itemId: string) {
  const user = await getCurrentUser();
  await togglePurchased(user.id, itemId);
  revalidatePath('/lists');
  return { success: true };
}

// Public (fără cont): rezervarea unui cadou de pe o listă publică
export async function reserveGift(shareId: string, itemId: string, name: string) {
  const parsed = ReserveSchema.safeParse({ name });
  if (!parsed.success) return { error: await localizedIssue(parsed.error) };
  const ip = (await headers()).get('x-real-ip') || (await headers()).get('x-forwarded-for')?.split(',')[0] || 'unknown';
  if (!rateLimit(`reserve:${ip}`, { limit: 10, windowMs: 60 * 60 * 1000 }).ok) return { error: await serverError('tooManyReservations') };
  const ok = await reserveItem(shareId, itemId, parsed.data.name);
  if (!ok) return { error: await serverError('alreadyReserved'), code: 'ALREADY_RESERVED' };
  revalidatePath(`/l/${shareId}`);
  return { success: true };
}

// ─────────────────────────────────────────
// PLAN DE WEEKEND (HOME-006)
// ─────────────────────────────────────────

export async function getWeekendPlan() {
  const user = await cellarReader();
  return weekendPlanFor(user.id);
}

// ─────────────────────────────────────────
// PIVNIȚA COMUNĂ (1.2 / 4.9, D15)
// ─────────────────────────────────────────

/** Pivnița în care lucrezi: rolul (pentru a ascunde butoanele de scriere) și a cui e, dacă nu e a ta. */
export async function getCellarContext() {
  const { role, shared, ownerName, cellarId } = await getCellar();
  return { role, shared, ownerName, cellarId, canEdit: canEdit(role) };
}

export async function getSharedCellarSettings() {
  const user = await getCurrentUser();
  const [cellars, members] = await Promise.all([cellarsFor(user.id), membersOf(user.id)]);
  return { ...cellars, members: members.map((m) => ({ id: m.id, role: m.role, name: m.user.name, email: m.user.email })) };
}

export async function createCellarInvite(role: CellarRole): Promise<{ error?: string; success?: boolean; url?: string; expiresAt?: Date }> {
  const user = await getCurrentUser();
  const invite = await createInvite(user.id, role);
  return { success: true, url: cellarInviteUrlFor(invite.token), expiresAt: invite.expiresAt };
}

export async function removeCellarMember(memberId: string) {
  const user = await getCurrentUser();
  await removeMember(user.id, memberId);
  revalidatePath('/settings');
  return { success: true };
}

export async function leaveSharedCellar(cellarId: string) {
  const user = await getCurrentUser();
  await leaveCellar(user.id, cellarId);
  revalidatePath('/', 'layout');
  return { success: true };
}

/** cellarId null = pivnița ta */
export async function switchCellar(cellarId: string | null) {
  const user = await getCurrentUser();
  await setActiveCellar(user.id, cellarId);
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function acceptCellarInvite(token: string) {
  const user = await getCurrentUser();
  const result = await acceptInvite(user.id, token?.toString() ?? '');
  if (result.error) return { error: await serverError(`invite.${result.error}`), code: result.error };
  revalidatePath('/', 'layout');
  return { success: true };
}

// ─────────────────────────────────────────
// HARTA PIVNIȚEI (4.1)
// ─────────────────────────────────────────

const mapError = async (result: { error?: string } | null | undefined) => (result?.error ? { error: await serverError(result.error) } : null);

/** Rafturile cu locașurile lor + vinurile din pivniță care se pot așeza */
export async function getCellarMap() {
  const user = await cellarReader();
  const [racks, wines] = await Promise.all([
    racksFor(user.id),
    prisma.wine.findMany({
      where: { userId: user.id, status: 'IN_CELLAR', quantity: { gt: 0 } },
      select: { id: true, name: true, producer: true, vintage: true, type: true, color: true, quantity: true, drinkFrom: true, drinkUntil: true },
      orderBy: { name: 'asc' },
    }),
  ]);
  return { racks, wines };
}

export async function createCellarRack(input: Record<string, any>) {
  const user = await cellarWriter();
  const result = await createRack(user.id, input);
  if (result.error) return mapError(result);
  revalidatePath('/wines/map');
  // mapError a întors deja eroarea, deci raftul există
  return { success: true, id: result.rack!.id };
}

export async function updateCellarRack(rackId: string, input: Record<string, any>) {
  const user = await cellarWriter();
  const result = await updateRack(user.id, rackId, input);
  if (result.error) return mapError(result);
  revalidatePath('/wines/map');
  return { success: true };
}

export async function deleteCellarRack(rackId: string) {
  const user = await cellarWriter();
  await deleteRack(user.id, rackId);
  revalidatePath('/wines/map');
  return { success: true };
}

// Intrare de la client: rândul, coloana și numărul de sticle sunt validate și convertite în server/cellarMap
export async function placeWineInSlot(input: { rackId: string; row: number | string; col: number | string; wineId: string; bottles?: number | string }) {
  const user = await cellarWriter();
  const result = await placeWine(user.id, input ?? ({} as typeof input), { actorId: user.actorId });
  if (result.error) return mapError(result);
  revalidatePath('/wines/map');
  revalidatePath(`/wines/${input.wineId}`);
  return { success: true };
}

export async function moveRackSlot(slotId: string, target: { rackId: string; row: number | string; col: number | string }) {
  const user = await cellarWriter();
  const result = await moveSlot(user.id, slotId, target ?? ({} as typeof target), { actorId: user.actorId });
  if (result.error) return mapError(result);
  revalidatePath('/wines/map');
  return { success: true };
}

export async function setRackSlotBottles(slotId: string, bottles: number | string) {
  const user = await cellarWriter();
  await setSlotBottles(user.id, slotId, bottles);
  revalidatePath('/wines/map');
  return { success: true };
}

export async function clearRackSlot(slotId: string) {
  const user = await cellarWriter();
  await clearSlot(user.id, slotId);
  revalidatePath('/wines/map');
  return { success: true };
}

export async function getWineSlots(wineId: string) {
  const user = await cellarReader();
  return slotsForWine(user.id, wineId);
}

// ─────────────────────────────────────────
// ISTORICUL VINULUI (1.2)
// ─────────────────────────────────────────

/** Ultimele înregistrări ale vinului, cu autorul (în pivnița comună), cea mai nouă prima */
export async function getWineHistory(wineId: string, { limit = 50 } = {}) {
  const user = await cellarReader();
  const logs = await prisma.wineLog.findMany({
    where: { wineId, userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { id: true, action: true, details: true, createdAt: true, userId: true, actorId: true, actor: { select: { name: true } }, user: { select: { name: true } } },
  });
  return { logs, viewerId: user.actorId };
}
