// Navigația principală (DESIGN-003, #91): aceleași destinații pe telefon (meniu plutitor) și pe desktop (bară laterală)
export interface NavItem {
  id: 'home' | 'cellar' | 'sommelier' | 'profile' | 'stats';
  label: string;
  href: string;
  match: string[];
  mobileMatch?: string[];
  desktopOnly?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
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
  '/planner', '/value', '/lists', '/tastings', '/wrapped', '/q', '/share',
];

// Foile de printat (etichete QR, raportul pentru asigurare) au fundal alb propriu; restul aplicației e pe tokenii temei
const PRINT_SHEET = /^\/wines\/[^/]+\/labels$|^\/value\/report$/;
const WINE_SUBPAGES = ['add', 'edit', 'import', 'map', 'receipt'];

// /wines/<id>, dar nu /wines/add, /wines/edit/<id>, /wines/import, /wines/map, /wines/receipt sau /wines/<id>/labels
export function isWineDetail(pathname: string): boolean {
  const match = /^\/wines\/([^/]+)$/.exec(pathname);
  return match !== null && !WINE_SUBPAGES.includes(match[1]);
}

// Formularul de vin are bara lui de acțiuni jos pe telefon, deci meniul plutitor se ascunde
const FOCUSED_ROUTES = ['/wines/add', '/wines/edit'];

function under(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function isNavActive(pathname: string, item: Pick<NavItem, 'match' | 'mobileMatch'>, { mobile = false } = {}): boolean {
  const routes = (mobile && item.mobileMatch) || item.match;
  return routes.some((route) => under(pathname, route));
}

export function showsAppNav(pathname: string): boolean {
  return APP_ROUTES.some((route) => under(pathname, route));
}

export function isRestyled(pathname: string): boolean {
  return !PRINT_SHEET.test(pathname);
}

// Pagina vinului are bara ei de jos („Deschide sticla”, „Notează”), ca formularul
export function hidesMobileNav(pathname: string): boolean {
  return isWineDetail(pathname) || FOCUSED_ROUTES.some((route) => under(pathname, route));
}
