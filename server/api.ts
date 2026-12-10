// ARCH-008: utilitare pentru API-ul /api/v1 (aplicația mobilă). Autentificare prin cookie sau Authorization: Bearer.
import { auth } from '../utils/auth';
import { rateLimited, unauthenticated, validationError, withApiHandler } from '../utils/errors';
import { rateLimit, tooManyRequestsMessage } from '../utils/rateLimit';
import { canEdit } from '../utils/cellars';
import { forbidden } from '../utils/errors';
import { cellarScopeFor } from './cellars';
import { z } from 'zod';

const API_LIMIT = { limit: 120, windowMs: 60 * 1000 };

export async function requireApiUser(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) throw unauthenticated();
  const limited = rateLimit(`api:${session.user.id}`, API_LIMIT);
  if (!limited.ok) throw rateLimited(tooManyRequestsMessage(limited.retryAfter), limited.retryAfter);
  return session.user;
}

// Handler autentificat: (request, { user, me, cellar, params, log, requestId })
// Pivnița activă (D15): user.id = proprietarul pivniței în care lucrezi (pentru vinuri, loturi, degustări), user.actorId și
// me = cine e logat. Cu { write: true }, cine are doar vizualizare primește 403 la scrieri (orice metodă în afară de GET).
// context: parametrii rutei Next și logger-ul cererii (vezi withApiHandler); ctx al handler-ului e extins cu user, me, cellar
export function apiRoute(scope: string, handler: (request: Request, ctx: any) => Promise<Response>, { write = false } = {}) {
  return withApiHandler(`api:${scope}`, async (request, context) => {
    const me = await requireApiUser(request);
    const cellar = await cellarScopeFor(me.id);
    if (write && request.method !== 'GET' && !canEdit(cellar.role)) throw forbidden();
    const user = { ...me, id: cellar.scopeId, actorId: me.id };
    const params = context?.params ? await context.params : {};
    return handler(request, { ...context, user, me, cellar, params, log: context.log.child({ userId: me.id }) });
  });
}

export async function readJson<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>> {
  const body = await request.json().catch(() => {
    throw validationError(undefined, 'Corpul cererii trebuie să fie JSON valid');
  });
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) throw validationError(z.flattenError(parsed.error).fieldErrors);
  return parsed.data;
}
