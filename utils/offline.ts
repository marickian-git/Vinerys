// PWA offline (6.1): sticlele deschise și degustările notate fără rețea intră într-o coadă locală (IndexedDB) și se trimit la revenire
// prin API-ul v1. Doar în browser.
import { appPath } from './appPath';

const DB = 'vinerys-offline';
const STORE = 'queue';
export const QUEUE_EVENT = 'vinerys-offline-queue';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const changed = (): void => {
  window.dispatchEvent(new Event(QUEUE_EVENT));
};

export interface OfflineAction {
  id: string;
  type: 'consume' | 'tasting';
  wineId: string;
  quantity?: number;
  data?: Record<string, unknown>;
  at: string;
}

export async function pendingActions(): Promise<OfflineAction[]> {
  return (await withStore<OfflineAction[]>('readonly', (store) => store.getAll())) ?? [];
}

export async function queueConsume(wineId: string, quantity = 1): Promise<void> {
  await withStore('readwrite', (store) => store.put({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, type: 'consume', wineId, quantity, at: new Date().toISOString() }));
  changed();
}

/** O degustare notată fără rețea (fără poze: ele cer încărcare) */
export async function queueTasting(wineId: string, tasting: Record<string, unknown>): Promise<void> {
  const { photoUrls, ...data } = tasting;
  await withStore('readwrite', (store) => store.put({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, type: 'tasting', wineId, data, at: new Date().toISOString() }));
  changed();
}

export async function clearOfflineData(): Promise<void> {
  await withStore('readwrite', (store) => store.clear()).catch(() => {});
  changed();
}

/**
 * Ce facem cu o acțiune din coadă după răspunsul serverului:
 * - sent: reușită, iese din coadă;
 * - failed: refuz definitiv (date invalide, vin șters, fără drept de scriere), iese din coadă și e raportată;
 * - retry: sesiune expirată (401), timeout, prea multe cereri sau eroare de server: rămâne în coadă, iar trimiterea
 *   se oprește până la următoarea revenire a rețelei sau deschidere a aplicației.
 */
export function outcomeFor(status: number): 'sent' | 'failed' | 'retry' {
  if (status >= 200 && status < 300) return 'sent';
  if ([400, 403, 404, 409, 410, 422].includes(status)) return 'failed';
  return 'retry';
}

export interface FlushResult {
  sent: number;
  failed: number;
  /** Trimiterea s-a oprit; acțiunile rămase așteaptă (needsSignIn: sesiunea a expirat) */
  paused?: boolean;
  needsSignIn?: boolean;
}

/**
 * Trimite acțiunile din coadă, în ordine (vezi outcomeFor). O eroare de rețea oprește trimiterea.
 * Un singur tab golește coada la un moment dat (Web Locks): altfel PWA-ul și un tab deschis ar trimite aceeași
 * sticlă de două ori.
 */
export async function flushQueue(): Promise<FlushResult> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks) return sendQueued();
  return locks.request('vinerys-offline-queue', { ifAvailable: true }, (lock) => (lock ? sendQueued() : { sent: 0, failed: 0 }));
}

async function sendQueued(): Promise<FlushResult> {
  const actions = (await pendingActions()).sort((a, b) => a.at.localeCompare(b.at));
  const result: FlushResult = { sent: 0, failed: 0 };
  for (const action of actions) {
    let response: Response;
    const request = action.type === 'tasting'
      ? { path: `/api/v1/wines/${action.wineId}/tastings`, body: action.data }
      : { path: `/api/v1/wines/${action.wineId}/consume`, body: { quantity: action.quantity } };
    try {
      response = await fetch(appPath(request.path), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request.body),
        credentials: 'same-origin',
      });
    } catch {
      result.paused = true;
      break;
    }
    const outcome = outcomeFor(response.status);
    if (outcome === 'retry') {
      result.paused = true;
      result.needsSignIn = response.status === 401;
      break;
    }
    result[outcome] += 1;
    await withStore('readwrite', (store) => store.delete(action.id));
  }
  if (result.sent || result.failed) changed();
  return result;
}

/**
 * Deschide o sticlă: online prin acțiunea de server, offline (sau la o eroare de rețea) în coadă.
 * Întoarce rezultatul acțiunii sau { queued: true }.
 */
export async function consumeOrQueue<R extends object>(wineId: string, consume: (wineId: string, quantity: number) => Promise<R>): Promise<Partial<R> & { queued?: true }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    await queueConsume(wineId);
    return { queued: true } as Partial<R> & { queued?: true };
  }
  try {
    return await consume(wineId, 1);
  } catch (error) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      await queueConsume(wineId);
      return { queued: true } as Partial<R> & { queued?: true };
    }
    throw error;
  }
}
