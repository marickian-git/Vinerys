import { configuredAppURL } from './appPath.mjs';

// Ruta publică e /crama/[shareId] sub basePath, deci URL-ul conține /crama de două ori când basePath=/crama
export function shareUrlFor(shareId) {
  return shareId ? `${configuredAppURL()}/crama/${shareId}` : null;
}

// Liste publice (SOCIAL-003): /l/[shareId]
export function listShareUrlFor(shareId) {
  return shareId ? `${configuredAppURL()}/l/${shareId}` : null;
}

// Invitația într-o pivniță comună (D15)
export function cellarInviteUrlFor(token) {
  return `${configuredAppURL()}/invite/${token}`;
}
