export function normalizeBasePath(value) {
    const raw = value?.toString().trim() || '';
    if (!raw || raw === '/') return '';
    return `/${raw.replace(/^\/+|\/+$/g, '')}`;
}

export function configuredBasePath(env = process.env) {
    return normalizeBasePath(env.NEXT_PUBLIC_BASE_URL ?? env.BASE_URL ?? process.env.NEXT_PUBLIC_BASE_URL ?? '');
}

export function configuredAppURL(env = process.env) {
    return (env.NEXT_PUBLIC_APP_URL ?? env.BETTER_AUTH_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
}

export function configuredAuthURL(env = process.env) {
    const appURL = configuredAppURL(env);
    const basePath = configuredBasePath(env);
    const originURL = basePath && appURL.endsWith(basePath)
        ? appURL.slice(0, -basePath.length)
        : appURL;
    return originURL.endsWith('/api/auth') ? originURL : `${originURL}/api/auth`;
}

export function configuredOrigin(env = process.env) {
    return new URL(configuredAppURL(env)).origin;
}

export function appPath(path = '/') {
    const basePath = configuredBasePath();
    const cleanPath = `/${path}`.replace(/\/+/g, '/');
    return `${basePath}${cleanPath === '/' ? '/' : cleanPath.replace(/\/$/, '')}`;
}

/**
 * Unde revii după autentificare (?callbackUrl=): doar căi relative din aplicație, fără basePath (îl pune routerul).
 * Orice altceva (URL absolut, //domeniu, \\) → fallback, ca să nu putem fi folosiți ca redirect deschis.
 */
export function safeCallbackPath(value, fallback = '/dashboard', basePath = configuredBasePath()) {
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
    const path = basePath && (value === basePath || value.startsWith(`${basePath}/`)) ? value.slice(basePath.length) || '/' : value;
    return path.startsWith('/') && !path.startsWith('//') ? path : fallback;
}
