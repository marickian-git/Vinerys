import { describe, expect, it } from 'vitest';
import { hidesMobileNav, isNavActive, isRestyled, NAV_ITEMS, showsAppNav } from '@/utils/navigation';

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
    expect(isRestyled('/stats')).toBe(false);
    expect(isRestyled('/wines')).toBe(true);
    expect(isRestyled('/wines/abc')).toBe(false);
  });

  it('ascunde meniul plutitor în formularul de vin', () => {
    expect(hidesMobileNav('/wines/add')).toBe(true);
    expect(hidesMobileNav('/wines/edit/abc')).toBe(true);
    expect(hidesMobileNav('/wines')).toBe(false);
    expect(hidesMobileNav('/wines/abc')).toBe(false);
  });
});
