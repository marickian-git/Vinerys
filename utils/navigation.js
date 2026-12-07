// Navigația principală (DESIGN-003, #91): aceleași destinații pe telefon (meniu plutitor) și pe desktop (bară laterală)
export const NAV_ITEMS = [
  // Pe telefon, Statistici nu are loc în meniu: se ajunge din Acasă, deci Acasă rămâne activ
  { id: 'home', label: 'Acasă', href: '/dashboard', match: ['/dashboard'], mobileMatch: ['/dashboard', '/stats'] },
  { id: 'cellar', label: 'Pivniță', href: '/wines', match: ['/wines'] },
  { id: 'sommelier', label: 'Sommelier', href: '/sommelier', match: ['/sommelier', '/pairing'] },
  // Uneltele de colecționar se deschid din Profil
  { id: 'profile', label: 'Profil', href: '/profile', match: ['/profile', '/settings', '/planner', '/value', '/lists', '/tastings', '/wrapped'] },
  { id: 'stats', label: 'Statistici', href: '/stats', match: ['/stats'], desktopOnly: true },
];

// Rutele aplicației (toate protejate în proxy.ts): doar aici apare navigația
const APP_ROUTES = [
  '/dashboard', '/stats', '/wines', '/sommelier', '/pairing', '/profile', '/settings',
  '/planner', '/value', '/lists', '/tastings', '/wrapped', '/q',
];

// Ecranele refăcute pe tokeni (2.4): fundalul de sub ele vine din temă, nu din paginile vechi (închise).
// Pivnița e refăcută doar ca listă; detaliul, adăugarea și editarea vinului sunt încă vechi.
const RESTYLED_ROUTES = ['/dashboard'];
const RESTYLED_PAGES = ['/wines'];

// Formularul de vin are bara lui de acțiuni jos pe telefon, deci meniul plutitor se ascunde
const FOCUSED_ROUTES = ['/wines/add', '/wines/edit'];

function under(pathname, route) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function isNavActive(pathname, item, { mobile = false } = {}) {
  const routes = (mobile && item.mobileMatch) || item.match;
  return routes.some((route) => under(pathname, route));
}

export function showsAppNav(pathname) {
  return APP_ROUTES.some((route) => under(pathname, route));
}

export function isRestyled(pathname) {
  return RESTYLED_PAGES.includes(pathname) || RESTYLED_ROUTES.some((route) => under(pathname, route));
}

export function hidesMobileNav(pathname) {
  return FOCUSED_ROUTES.some((route) => under(pathname, route));
}
