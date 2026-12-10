// Cache pentru scanări AI (AI-008). Cheia e SHA-256 pe octeții imaginii: aceeași poză → același rezultat, fără apel AI.
// Se cache-uiesc doar identificările sigure, iar intrările expiră (modelele și datele se îmbunătățesc în timp).
import { createHash } from 'node:crypto';

export const SCAN_CACHE_MIN_CONFIDENCE = 0.6;
export const SCAN_CACHE_MAX_AGE_DAYS = 180;

// db = clientul Prisma (sau o tranzacție); rezultatul scanării e JSON (de aici `any`)
export function hashImage(imageBase64: string): string {
  const payload = imageBase64.replace(/^data:[^;]+;base64,/, '');
  return createHash('sha256').update(Buffer.from(payload, 'base64')).digest('hex');
}

export function isCacheable(result: any): boolean {
  const confidence = result?.confidence?.identity ?? 0;
  return Boolean(result?.name || result?.producer) && confidence >= SCAN_CACHE_MIN_CONFIDENCE;
}

export function isFresh(entry: { createdAt: Date | string } | null | undefined, now = new Date(), maxAgeDays = SCAN_CACHE_MAX_AGE_DAYS): boolean {
  return Boolean(entry) && now.getTime() - new Date(entry!.createdAt).getTime() < maxAgeDays * 24 * 60 * 60 * 1000;
}

export async function findCachedScan(db: any, imageHash: string, now = new Date()) {
  const entry = await db.scanCache.findUnique({ where: { imageHash } });
  if (!isFresh(entry, now)) return null;
  await db.scanCache.update({ where: { imageHash }, data: { hits: { increment: 1 }, lastHitAt: now } });
  return entry;
}

export async function storeScan(db: any, imageHash: string, { result, sources }: { result: any; sources: unknown }): Promise<boolean> {
  if (!isCacheable(result)) return false;
  const data = { result, providers: sources, confidence: result.confidence?.identity ?? 0, createdAt: new Date() };
  await db.scanCache.upsert({ where: { imageHash }, create: { imageHash, ...data }, update: data });
  return true;
}
