// Sesiunea și pivnița activă, citite o singură dată pe cerere (React cache): layout-ul, pagina și acțiunile chemate
// la randare le împart, în loc să citească fiecare sesiunea și să interogheze din nou pivnița.
import { cache } from 'react';
import { headers } from 'next/headers';
import { auth } from '../utils/auth';
import { cellarScopeFor } from './cellars';

/** Sesiunea curentă sau null (fără cont, sesiune expirată sau eroare la citire) */
export const currentSession = cache(async () => auth.api.getSession({ headers: await headers() }).catch(() => null));

/** Pivnița activă a utilizatorului (D15): a cui e, rolul și dacă e comună */
export const currentCellarScope = cache(async (userId: string) => cellarScopeFor(userId));
