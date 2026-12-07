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
// Din Pivniță sunt refăcute lista și pagina vinului; adăugarea, editarea, importul și etichetele QR sunt încă vechi.
const RESTYLED_ROUTES = ['/dashboard', '/sommelier', '/pairing', '/planner', '/value', '/lists', '/tastings', '/wrapped', '/q', '/profile', '/settings', '/stats'];
const RESTYLED_PAGES = ['/wines'];
const WINE_SUBPAGES = ['add', 'edit', 'import'];

// /wines/<id>, dar nu /wines/add, /wines/edit/<id>, /wines/import sau /wines/<id>/labels
export function isWineDetail(pathname) {
  const match = /^\/wines\/([^/]+)$/.exec(pathname);
  return Boolean(match) && !WINE_SUBPAGES.includes(match[1]);
}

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
  return RESTYLED_PAGES.includes(pathname) || isWineDetail(pathname) || RESTYLED_ROUTES.some((route) => under(pathname, route));
}

// Pagina vinului are bara ei de jos („Deschide sticla”, „Notează”), ca formularul
export function hidesMobileNav(pathname) {
  return isWineDetail(pathname) || FOCUSED_ROUTES.some((route) => under(pathname, route));
}
