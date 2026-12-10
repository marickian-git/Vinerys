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
 * Trimite acțiunile din coadă, în ordine. O eroare de rețea oprește (se reîncearcă la următoarea revenire);
 * un răspuns al serverului, chiar și o eroare (ex. nu mai sunt sticle), scoate acțiunea din coadă.
 * Întoarce { sent, failed }.
 */
export async function flushQueue(): Promise<{ sent: number; failed: number }> {
  const actions = (await pendingActions()).sort((a, b) => a.at.localeCompare(b.at));
  let sent = 0;
  let failed = 0;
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
      break;
    }
    if (response.ok) sent += 1;
    else failed += 1;
    await withStore('readwrite', (store) => store.delete(action.id));
  }
  if (sent || failed) changed();
  return { sent, failed };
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
