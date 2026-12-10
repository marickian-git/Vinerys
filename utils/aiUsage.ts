// AI-013: o linie în ai_usage per apel de agent, cu tokeni și cost estimat. Nu aruncă: consumul e informativ.
import prisma from './db';
import { estimateCostUsd } from './aiPricing';
import type { QuotaKind } from './platformAI';
import { type Logger, serializeError } from './logger';

export interface UsageEntry {
  agentId?: string | null;
  provider: string;
  model?: string | null;
  operation: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
  latencyMs?: number | null;
  success: boolean;
  source?: string;
  pricing?: { input?: unknown; output?: unknown } | null;
  billingType?: string | null;
}

export async function recordAIUsage(userId: string, requestId: string, entries: UsageEntry[] | null | undefined = [], log?: Logger): Promise<void> {
  if (!entries?.length) return;
  try {
    await prisma.aIUsage.createMany({
      data: entries.map((entry) => ({
        userId,
        requestId,
        agentId: entry.agentId,
        provider: entry.provider,
        model: entry.model,
        operation: entry.operation,
        inputTokens: entry.inputTokens,
        outputTokens: entry.outputTokens,
        costUsd: estimateCostUsd(entry),
        latencyMs: entry.latencyMs,
        success: entry.success,
        source: entry.source ?? 'byo',
      })),
    });
  } catch (error) {
    log?.error('ai usage write failed', { error: serializeError(error) });
  }
}

// AI-012: câte cereri pe cheile platformei a făcut utilizatorul luna aceasta (o cerere = un requestId)
const OPERATIONS: Record<QuotaKind, string[]> = { scan: ['scan_identify', 'dish_photo'], text: ['pairing', 'sommelier', 'voice'] };

export async function platformRequestsThisMonth(userId: string, kind: QuotaKind, since: Date): Promise<number> {
  const rows = await prisma.aIUsage.findMany({
    where: { userId, source: 'platform', operation: { in: OPERATIONS[kind] }, createdAt: { gte: since } },
    distinct: ['requestId'],
    select: { requestId: true },
  });
  return rows.length;
}
