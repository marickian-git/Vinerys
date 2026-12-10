// Agenții AI ai utilizatorului (AI-005, 1.1): listare, salvare, descoperirea modelelor, test, ștergere.
// Erorile noastre ies ca errorKey (traduse în utils/actions.ts, messages/*.json → errors); cele ale furnizorului sau ale
// verificării URL-ului (SSRF, utils/aiUrlSecurity) ies ca error, cu textul lor.
import prisma from '../utils/db';
import { decryptSecret, encryptSecret } from '../utils/aiSecrets';
import { getProviderDefinition, isKnownProvider } from '../utils/aiProviderRegistry';
import { validateProviderBaseUrl } from '../utils/aiUrlSecurity';
import { type AgentConfig, listProviderModels } from '../utils/aiProviders';
import type { Logger } from '../utils/logger';
import { platformRequestsThisMonth } from '../utils/aiUsage';
import { type QuotaKind, chooseAgents, monthStart, platformAgents, quotaFor } from '../utils/platformAI';

type AgentResult<T = object> = T & { errorKey?: string; error?: string };

export async function agentsFor(userId: string) {
  const agents = await prisma.aIAgent.findMany({
    where: { userId },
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

/** input: deja validat de AIAgentInputSchema */
export async function saveAgent(userId: string, input: Record<string, any>): Promise<AgentResult<{ success?: boolean }>> {
  const { name, provider, model } = input;
  if (!isKnownProvider(provider)) return { errorKey: 'invalidProvider' };

  const definition = getProviderDefinition(provider);
  let baseUrl = input.baseUrl || definition.baseUrl || null;
  if (provider === 'openai-compatible' && !baseUrl) return { errorKey: 'baseUrlRequired' };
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
    const existing = await prisma.aIAgent.findFirst({ where: { id: input.id, userId } });
    if (!existing) return { errorKey: 'agentNotFound' };
    if (apiKey) values.encryptedApiKey = encryptSecret(apiKey);
    await prisma.aIAgent.update({ where: { id: existing.id }, data: values });
  } else {
    if (!apiKey) return { errorKey: 'apiKeyRequired' };
    await prisma.aIAgent.create({
      // values e construit câmp cu câmp din formular, deci Prisma nu-i poate verifica forma
      data: { ...values, encryptedApiKey: encryptSecret(apiKey), userId } as any,
    });
  }
  return { success: true };
}

/** Modelele furnizorului, cu cheia din formular sau, la editare, cu cheia salvată a agentului */
export async function discoverModels(userId: string, input: Record<string, any>): Promise<AgentResult<{ status: string; models?: any[] }>> {
  const provider = input?.provider?.toString();
  let apiKey = input?.apiKey?.toString().trim();
  if (!apiKey && input?.id) {
    const existing = await prisma.aIAgent.findFirst({ where: { id: input.id, userId } });
    if (existing) apiKey = decryptSecret(existing.encryptedApiKey);
  }
  if (!provider || !apiKey) return { status: 'ERROR', errorKey: 'providerKeyRequired' };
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
      : { status: 'UNSUPPORTED', models: [], errorKey: 'modelsUnsupported' };
  } catch (error: any) {
    return {
      status: error.providerStatus || (error.status === 401 || error.status === 403 ? 'AUTH_ERROR' : error.status === 429 ? 'RATE_LIMITED' : 'ERROR'),
      errorKey: 'modelsError',
    };
  }
}

/** Verifică un model înainte de salvare: există în catalog și acceptă imagini */
export async function checkModelConfiguration(input: Record<string, any>): Promise<AgentResult<{ status: string; model?: any }>> {
  const provider = input?.provider?.toString();
  const model = input?.model?.toString().trim();
  const apiKey = input?.apiKey?.toString().trim();
  if (!provider || !model || !apiKey) return { status: 'ERROR', errorKey: 'providerModelKeyRequired' };
  try {
    const models = await listProviderModels({ provider, providerType: input.providerType, baseUrl: input.baseUrl, apiKey, timeoutMs: 20000, capabilities: input.capabilities });
    const selected = models.find((item) => item.id === model);
    if (!selected && models.length) return { status: 'MODEL_UNAVAILABLE', errorKey: 'modelNotInCatalog' };
    if (selected?.imageInput === false) return { status: 'IMAGE_UNSUPPORTED', errorKey: 'modelNoImages' };
    return { status: selected?.imageInput === true ? 'SUCCESS' : 'IMAGE_UNKNOWN', model: selected || { id: model, name: model } };
  } catch (error: any) {
    return { status: error.providerStatus || 'ERROR', errorKey: 'modelCheckFailed' };
  }
}

/** Testează un agent salvat și îi notează starea (lastStatus, lastCheckedAt) */
export async function testAgent(userId: string, id: string): Promise<AgentResult<{ success?: boolean; status?: string; models?: any[] }>> {
  const agent = await prisma.aIAgent.findFirst({ where: { id, userId } });
  if (!agent) return { errorKey: 'agentNotFound' };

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

export type AgentChoice =
  | { agents: AgentConfig[]; source?: string; quota: number; error?: undefined }
  | { agents?: undefined; source?: undefined; quota: number; error: 'NO_AGENTS' | 'QUOTA_EXCEEDED' };

/**
 * Agenții pentru o cerere AI (AI-012): cei proprii, activi, în ordinea priorității; altfel cheile platformei, în limita cotei
 * lunare. Un agent cu cheie care nu se poate decripta (ex. secret schimbat) e sărit, nu blochează cererea.
 */
export async function agentChoiceFor(userId: string, kind: QuotaKind, { log }: { log?: Logger } = {}): Promise<AgentChoice> {
  const [owner, saved] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
    prisma.aIAgent.findMany({ where: { userId, enabled: true }, orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }] }),
  ]);
  const agents = saved.flatMap((agent) => {
    try {
      return [{ ...agent, apiKey: decryptSecret(agent.encryptedApiKey) }];
    } catch {
      log?.error('agent key cannot be decrypted', { agentId: agent.id, provider: agent.provider });
      return [];
    }
  });
  const platform = platformAgents();
  const quota = quotaFor(owner, kind);
  const used = agents.length || !platform.length ? 0 : await platformRequestsThisMonth(userId, kind, monthStart());
  const choice = chooseAgents<AgentConfig>({ ownAgents: agents, platform, used, quota });
  if (choice.error) return { error: choice.error, quota };
  return { agents: choice.agents ?? [], source: choice.source, quota };
}

export async function deleteAgent(userId: string, id: string): Promise<void> {
  await prisma.aIAgent.deleteMany({ where: { id, userId } });
}

// ── Consum AI (AI-013) ──

// Rezumat pe ultimele 6 luni: per lună și per agent pentru utilizator; adminul vede și totalul platformei
export async function usageSummaryFor(user: { id: string; role?: string | null }) {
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
