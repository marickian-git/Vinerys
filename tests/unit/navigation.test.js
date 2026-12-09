import { describe, expect, it } from 'vitest';
import { hidesMobileNav, isNavActive, isRestyled, isWineDetail, NAV_ITEMS, showsAppNav } from '@/utils/navigation';

const byId = Object.fromEntries(NAV_ITEMS.map((item) => [item.id, item]));

describe('navigația principală', () => {
  it('apare doar pe rutele aplicației', () => {
    for (const path of ['/dashboard', '/stats', '/wines', '/wines/abc', '/wines/add', '/sommelier', '/profile', '/settings']) {
      expect(showsAppNav(path), path).toBe(true);
    }
    for (const path of ['/', '/sign-in', '/sign-up', '/design', '/crama/xyz', '/offline', '/winesx']) {
      expect(showsAppNav(path), path).toBe(false);
    }
  });

  it('marchează o singură destinație activă', () => {
    const active = (path) => NAV_ITEMS.filter((item) => isNavActive(path, item)).map((item) => item.id);
    expect(active('/dashboard')).toEqual(['home']);
    expect(active('/wines/abc')).toEqual(['cellar']);
    expect(active('/settings')).toEqual(['profile']);
    expect(active('/profile')).toEqual(['profile']);
    expect(active('/winesx')).toEqual([]);
    expect(isNavActive('/sommelier', byId.sommelier)).toBe(true);
    // Statistici: activ în bara laterală; pe telefon rămâne activ Acasă
    expect(active('/stats')).toEqual(['stats']);
    expect(isNavActive('/stats', byId.home, { mobile: true })).toBe(true);
  });

  it('știe ce ecrane sunt refăcute pe tokeni', () => {
    expect(isRestyled('/dashboard')).toBe(true);
    expect(isRestyled('/stats')).toBe(true);
    expect(isRestyled('/wines')).toBe(true);
    expect(isRestyled('/wines/abc')).toBe(true);
    expect(isRestyled('/wines/add')).toBe(true);
    expect(isRestyled('/wines/abc/labels')).toBe(false);
    expect(isRestyled('/wines/edit/abc')).toBe(true);
    expect(isRestyled('/value/report')).toBe(false);
    for (const path of ['/sign-in', '/settings', '/profile', '/crama/abc', '/legal/privacy', '/offline']) {
      expect(isRestyled(path), path).toBe(true);
    }
  });

  it('recunoaște pagina unui vin', () => {
    expect(isWineDetail('/wines/abc')).toBe(true);
    for (const path of ['/wines', '/wines/add', '/wines/import', '/wines/map', '/wines/receipt', '/wines/edit/abc', '/wines/abc/labels', '/winesx/abc']) {
      expect(isWineDetail(path), path).toBe(false);
    }
    // Harta și bonul nu au bara de jos a vinului, deci păstrează meniul plutitor
    expect(hidesMobileNav('/wines/map')).toBe(false);
    expect(hidesMobileNav('/wines/receipt')).toBe(false);
    expect(showsAppNav('/share')).toBe(true);
  });

  it('noile pagini de pe main au meniul aplicației', () => {
    for (const path of ['/pairing', '/planner', '/value', '/lists', '/tastings', '/wrapped', '/q/abc']) {
      expect(showsAppNav(path), path).toBe(true);
    }
    expect(isNavActive('/pairing', byId.sommelier)).toBe(true);
    expect(isNavActive('/planner', byId.profile)).toBe(true);
  });

  it('ascunde meniul plutitor în formularul de vin și pe pagina vinului (au bara lor)', () => {
    expect(hidesMobileNav('/wines/add')).toBe(true);
    expect(hidesMobileNav('/wines/edit/abc')).toBe(true);
    expect(hidesMobileNav('/wines')).toBe(false);
    expect(hidesMobileNav('/wines/abc')).toBe(true);
    expect(hidesMobileNav('/wines/abc/labels')).toBe(false);
  });
});
