import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import { auth } from '@/utils/auth';
import prisma from '@/utils/db';
import { type AgentConfig, analyzeWineLabelEnsemble, AI_PROVIDERS } from '@/utils/aiProviders';
import { decryptSecret } from '@/utils/aiSecrets';
import { LIMITS, rateLimit } from '@/utils/rateLimit';
import { serializeError, type Logger } from '@/utils/logger';
import { ScanRequestSchema } from '@/schemas/ai';
import { findCachedScan, hashImage, storeScan } from '@/utils/scanCache';
import { localeFromRequestHeaders } from '@/utils/locale';
import { platformRequestsThisMonth, recordAIUsage } from '@/utils/aiUsage';
import { chooseAgents, monthStart, platformAgents, quotaFor } from '@/utils/platformAI';
import { notFound, rateLimited, unauthenticated, validationError, withApiHandler } from '@/utils/errors';
import { eventStreamResponse, wantsEventStream } from '@/utils/sse';

// Eroarea unui agent din ansamblul de scanare (utils/aiProviders); raw/parsed/normalized nu pleacă la client
type ProviderError = { agentId?: string; provider?: string; providerStatus?: string; resultStatus?: string; error?: string; [field: string]: any };

function publicProviderErrors(items: ProviderError[] = []) {
  return items.map(({ raw, parsed, normalized, ...item }) => item);
}

function providerStatusFor(item: ProviderError) {
  if (item.providerStatus === 'RATE_LIMITED') return 'Rate limited';
  if (item.providerStatus === 'MODEL_UNAVAILABLE') return 'Model unavailable';
  if (item.resultStatus === 'EMPTY') return 'Invalid result';
  if (item.providerStatus === 'TIMEOUT') return 'Provider unavailable';
  return item.error?.startsWith('401:') || item.error?.startsWith('403:') ? 'Invalid credentials' : item.error?.startsWith('404:') ? 'Model unavailable' : item.error?.startsWith('429:') ? 'Rate limited' : 'Provider unavailable';
}


// Istoricul scanărilor (wine_log SCAN_AI); o eroare aici nu blochează răspunsul
async function logScan(userId: string, details: Record<string, any>, log: Logger) {
  try {
    await prisma.wineLog.create({
      data: {
        wineId: null,
        userId,
        action: 'SCAN_AI',
        details: { ...details, wineCreated: false, timestamp: new Date().toISOString() },
      },
    });
  } catch (err: any) {
    log.error('wine log write failed', { error: serializeError(err) });
  }
}

export const POST = withApiHandler('ai-scan', async (request, { log: baseLog, requestId }) => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) throw unauthenticated();

  // Mesajele pentru utilizator, în limba interfeței
  const t = await getTranslations('errors');
  const limited = rateLimit(`ai-scan:${session.user.id}`, LIMITS.aiScan);
  if (!limited.ok) throw rateLimited(t('tooManyRequests', { minutes: Math.ceil(limited.retryAfter / 60) }), limited.retryAfter);

  const operationId = requestId;
  const startedAt = Date.now();
  const log = baseLog.child({ userId: session.user.id });
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      aiAgents: {
        where: { enabled: true },
        orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
      },
    },
  });
  if (!user) throw notFound('Utilizator negăsit');

  const body = await request.json().catch(() => {
    throw validationError(undefined, 'Date invalide (imageBase64 lipsă)');
  });
  const parsedBody = ScanRequestSchema.safeParse(body ?? {});
  if (!parsedBody.success) throw validationError(undefined, parsedBody.error.issues[0]?.message);
  const { imageBase64, mimeType, force } = parsedBody.data;

  // AI-008: aceeași imagine scanată deja → rezultatul din cache, fără apel AI.
  // Textele îmbogățirii (note, asocieri, servire) sunt în limba utilizatorului, deci cache-ul e pe limbă;
  // româna păstrează cheia veche, ca intrările existente să rămână valide
  const language = localeFromRequestHeaders(request.headers);
  const imageHash = language === 'ro' ? hashImage(imageBase64) : `${hashImage(imageBase64)}:${language}`;
  if (!force) {
    const cached = await findCachedScan(prisma, imageHash).catch((err) => {
      log.warn('scan cache read failed', { error: serializeError(err) });
      return null;
    });
    if (cached) {
      await logScan(user.id, { operationId, cached: true, providers: cached.providers, durationMs: Date.now() - startedAt, imageMimeType: mimeType, aiResult: cached.result }, log);
      log.info('scan served from cache', { durationMs: Date.now() - startedAt, providers: cached.providers });
      return NextResponse.json({
        success: true,
        cached: true,
        operationId,
        providers: cached.providers,
        providerErrors: [],
        enrichmentErrors: [],
        data: cached.result,
        wine: null,
      });
    }
  }

  // Un agent cu cheie care nu se poate decripta (ex. secret schimbat) e sărit, nu blochează scanarea
  const agents = user.aiAgents.flatMap((agent) => {
    try {
      return [{ ...agent, apiKey: decryptSecret(agent.encryptedApiKey) }];
    } catch {
      log.error('agent key cannot be decrypted', { agentId: agent.id, provider: agent.provider });
      return [];
    }
  });
  // AI-012: cheile proprii au prioritate; altfel cheile platformei, în limita cotei lunare
  const platform = platformAgents();
  const used = agents.length || !platform.length ? 0 : await platformRequestsThisMonth(user.id, 'scan', monthStart());
  const quota = quotaFor(user, 'scan');
  const choice = chooseAgents<AgentConfig>({ ownAgents: agents, platform, used, quota });
  if (choice.error) {
    throw choice.error === 'QUOTA_EXCEEDED'
      ? rateLimited(t('quotaExceeded', { quota }))
      : validationError(undefined, t('noAgents'));
  }

  // Fără eroare (aruncată mai sus), alegerea are mereu agenți
  const scanAgents = choice.agents ?? [];
  const runScan = async (onProgress?: (event: unknown) => void) => {
    let scanResult;
    try {
      log.info('scan started', { agents: scanAgents.length, source: choice.source, providers: scanAgents.map((agent) => agent.provider) });
      scanResult = await analyzeWineLabelEnsemble(imageBase64, mimeType, scanAgents, { providers: [], onProgress, language });
      await Promise.all(scanResult.successfulAgentIds.map((id: string) => prisma.aIAgent.updateMany({
        where: { id, userId: user.id },
        data: { lastStatus: 'Healthy', lastError: null, lastCheckedAt: new Date() },
      })));
      await Promise.all(scanResult.errors.filter((item: ProviderError) => item.agentId).map((item: ProviderError) => prisma.aIAgent.updateMany({
        where: { id: item.agentId, userId: user.id },
        data: {
          lastStatus: providerStatusFor(item),
          lastError: (item.error ?? '').slice(0, 500),
          lastCheckedAt: new Date(),
        },
      })));
    } catch (err: any) {
      await Promise.all((err.providerErrors || []).filter((item: ProviderError) => item.agentId).map((item: ProviderError) => prisma.aIAgent.updateMany({
        where: { id: item.agentId, userId: user.id },
        data: {
          lastStatus: providerStatusFor(item),
          lastError: (item.error ?? '').slice(0, 500),
          lastCheckedAt: new Date(),
        },
      })));
      await recordAIUsage(user.id, operationId, err.usage, log);
      log.error('scan failed', {
        error: serializeError(err),
        durationMs: Date.now() - startedAt,
        providerErrors: publicProviderErrors(err.providerErrors || []),
      });
      return {
        status: 502,
        body: {
          error: 'Scanarea nu a putut fi finalizată. Verifică agenții AI configurați.',
          code: 'AI_FAILED',
          operationId,
          providerErrors: publicProviderErrors(err.providerErrors || []),
        },
      };
    }

    await logScan(user.id, {
      operationId,
      providers: scanResult.sources,
      providerErrors: scanResult.errors,
      enrichmentErrors: scanResult.enrichmentErrors || [],
      identificationConfidence: scanResult.result.identification?.confidence ?? scanResult.result.confidence?.identity ?? null,
      enrichmentConfidence: scanResult.result.enrichment?.confidence ?? null,
      drinkingWindow: {
        from: scanResult.result.drinkFrom ?? null,
        until: scanResult.result.drinkUntil ?? null,
        confidence: scanResult.result.confidence?.drinkWindow ?? null,
        basis: scanResult.result.drinkWindowBasis ?? null,
      },
      durationMs: Date.now() - startedAt,
      imageMimeType: mimeType,
      aiResult: scanResult.result,
    }, log);

    await recordAIUsage(user.id, operationId, scanResult.usage, log);
    await storeScan(prisma, imageHash, scanResult).catch((err) => {
      log.warn('scan cache write failed', { error: serializeError(err) });
    });

    log.debug('provider pipeline', { providerDebug: scanResult.providerDebug });
    log.info('scan completed', {
      durationMs: Date.now() - startedAt,
      providers: scanResult.sources,
      agentTimings: scanResult.agentTimings,
      identityConfidence: scanResult.result.confidence?.identity ?? null,
      drinkFrom: scanResult.result.drinkFrom ?? null,
      drinkUntil: scanResult.result.drinkUntil ?? null,
    });

    return {
      status: 200,
      body: {
        success: true,
        operationId,
        providers: scanResult.sources,
        providerErrors: publicProviderErrors(scanResult.errors),
        enrichmentErrors: scanResult.enrichmentErrors || [],
        cached: false,
        data: scanResult.result,
        wine: null,
      },
    };
  };

  // AI-009: cu `Accept: text/event-stream` clientul primește etapele pe parcurs, apoi rezultatul (același JSON)
  if (wantsEventStream(request)) {
    return eventStreamResponse(async (send) => {
      send('progress', { stage: 'upload' });
      const scan = await runScan((event) => send('progress', event)).catch((err) => {
        log.error('scan stream failed', { error: serializeError(err) });
        return { status: 500, body: { error: 'Eroare internă la scanare', code: 'INTERNAL', operationId } };
      });
      send('result', { status: scan.status, ...scan.body });
    }, { 'x-request-id': requestId });
  }

  const scan = await runScan();
  return NextResponse.json(scan.body, { status: scan.status });
});
