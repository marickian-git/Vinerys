import { describe, expect, it } from 'vitest';
import { outcomeFor } from '@/utils/offline';

// 6.1: ce se întâmplă cu o acțiune din coada offline după răspunsul serverului
describe('coada offline', () => {
  it('reușita iese din coadă', () => {
    expect(outcomeFor(200)).toBe('sent');
    expect(outcomeFor(201)).toBe('sent');
  });

  it('refuzurile definitive ies din coadă și sunt raportate', () => {
    for (const status of [400, 403, 404, 409, 410, 422]) expect(outcomeFor(status)).toBe('failed');
  });

  it('sesiunea expirată, limitarea și erorile de server lasă acțiunea în coadă', () => {
    for (const status of [401, 408, 429, 500, 502, 503, 504]) expect(outcomeFor(status)).toBe('retry');
  });
});
