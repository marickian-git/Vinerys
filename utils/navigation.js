// Navigația principală (DESIGN-003, #91): aceleași destinații pe telefon (meniu plutitor) și pe desktop (bară laterală)
export const NAV_ITEMS = [
  { id: 'home', label: 'Acasă', href: '/dashboard', match: ['/dashboard'] },
  { id: 'cellar', label: 'Pivniță', href: '/wines', match: ['/wines'] },
  { id: 'sommelier', label: 'Sommelier', href: '/sommelier', match: ['/sommelier'] },
  { id: 'profile', label: 'Profil', href: '/profile', match: ['/profile', '/settings'] },
];

// Rutele aplicației (toate protejate în proxy.ts): doar aici apare navigația
const APP_ROUTES = ['/dashboard', '/wines', '/sommelier', '/profile', '/settings'];

// Formularul de vin are bara lui de acțiuni jos pe telefon, deci meniul plutitor se ascunde
const FOCUSED_ROUTES = ['/wines/add', '/wines/edit'];

function under(pathname, route) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function isNavActive(pathname, item) {
  return item.match.some((route) => under(pathname, route));
}

export function showsAppNav(pathname) {
  return APP_ROUTES.some((route) => under(pathname, route));
}

export function hidesMobileNav(pathname) {
  return FOCUSED_ROUTES.some((route) => under(pathname, route));
}
