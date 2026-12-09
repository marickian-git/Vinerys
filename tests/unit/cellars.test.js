import { describe, expect, it } from 'vitest';
import { canEdit, canManage, inviteStatus, resolveCellarScope } from '@/utils/cellars';

const membership = (cellarId, ownerId, role = 'EDITOR') => ({ cellarId, role, cellar: { ownerId } });

describe('pivnița comună (D15)', () => {
  it('fără pivniță aleasă: lucrezi în pivnița ta, ca proprietar', () => {
    expect(resolveCellarScope({ id: 'ana' }, [membership('c1', 'ion')])).toEqual({ scopeId: 'ana', cellarId: null, role: 'OWNER', shared: false });
  });

  it('pivnița aleasă la care ești membru: vinurile vin de la proprietarul ei, cu rolul tău', () => {
    expect(resolveCellarScope({ id: 'ana', activeCellarId: 'c1' }, [membership('c1', 'ion', 'VIEWER')]))
      .toEqual({ scopeId: 'ion', cellarId: 'c1', role: 'VIEWER', shared: true });
  });

  it('ai fost scos din pivniță: revii automat în a ta', () => {
    expect(resolveCellarScope({ id: 'ana', activeCellarId: 'c1' }, [])).toMatchObject({ scopeId: 'ana', role: 'OWNER', shared: false });
  });

  it('drepturile pe rol', () => {
    expect(['OWNER', 'EDITOR', 'VIEWER'].map(canEdit)).toEqual([true, true, false]);
    expect(['OWNER', 'EDITOR', 'VIEWER'].map(canManage)).toEqual([true, false, false]);
  });

  it('invitația: o singură folosire și expiră', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    expect(inviteStatus(null, now)).toBe('missing');
    expect(inviteStatus({ acceptedAt: now, expiresAt: '2026-12-10' }, now)).toBe('used');
    expect(inviteStatus({ expiresAt: '2026-12-08' }, now)).toBe('expired');
    expect(inviteStatus({ expiresAt: '2026-12-16' }, now)).toBe('valid');
  });
});

describe('întoarcerea după autentificare (invitații)', () => {
  it('doar căi relative din aplicație; basePath-ul se taie', async () => {
    const { safeCallbackPath } = await import('@/utils/appPath');
    expect(safeCallbackPath('/invite/abc', '/dashboard', '/crama')).toBe('/invite/abc');
    expect(safeCallbackPath('/crama/wines', '/dashboard', '/crama')).toBe('/wines');
    expect(safeCallbackPath('/crama', '/dashboard', '/crama')).toBe('/');
    expect(safeCallbackPath('https://rau.example', '/dashboard', '/crama')).toBe('/dashboard');
    expect(safeCallbackPath('//rau.example/x', '/dashboard', '/crama')).toBe('/dashboard');
    expect(safeCallbackPath('/\\rau.example', '/dashboard', '/crama')).toBe('/dashboard');
    expect(safeCallbackPath(null, '/dashboard', '/crama')).toBe('/dashboard');
  });
});
