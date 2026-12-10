// Rate limiting în memorie (fereastră glisantă), per cheie (ex. userId + acțiune).
// Suficient pentru o singură instanță; la scalare orizontală se mută în Redis/DB.
const buckets = new Map<string, number[]>();
const MAX_KEYS = 10_000;

export interface RateLimitRule {
  limit: number;
  windowMs: number;
}

export const LIMITS: Record<'aiScan' | 'upload' | 'passwordChange', RateLimitRule> = {
  aiScan: { limit: 10, windowMs: 10 * 60 * 1000 },
  upload: { limit: 30, windowMs: 10 * 60 * 1000 },
  passwordChange: { limit: 5, windowMs: 10 * 60 * 1000 },
};

// Uniune discriminată: în modul strict, `!limited.ok` garantează `retryAfter`
export type RateLimitResult = { ok: true; retryAfter?: undefined } | { ok: false; retryAfter: number };

export function rateLimit(key: string, { limit, windowMs }: RateLimitRule): RateLimitResult {
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((time) => now - time < windowMs);

  if (hits.length >= limit) {
    buckets.set(key, hits);
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - hits[0])) / 1000) };
  }

  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > MAX_KEYS) {
    for (const [bucketKey, times] of buckets) {
      if (!times.length || now - times[times.length - 1] > windowMs) buckets.delete(bucketKey);
    }
  }
  return { ok: true };
}

export function tooManyRequestsMessage(retryAfter: number): string {
  const minutes = Math.ceil(retryAfter / 60);
  return `Prea multe încercări. Încearcă din nou în ${minutes} ${minutes === 1 ? 'minut' : 'minute'}.`;
}
