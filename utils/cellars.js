// Pivnița comună (1.2 / 4.9, D15): în ce pivniță lucrează utilizatorul și ce are voie să facă. Funcții pure.

export const CELLAR_ROLES = ['OWNER', 'EDITOR', 'VIEWER'];
export const INVITE_ROLES = ['EDITOR', 'VIEWER'];
export const INVITE_TTL_DAYS = 7;

/**
 * Pivnița activă: cea aleasă (user.activeCellarId), dacă utilizatorul e încă membru; altfel a lui.
 * scopeId = proprietarul pivniței; vinurile, loturile, istoricul și degustările se citesc și se scriu pe el.
 * memberships: [{ cellarId, role, cellar: { ownerId } }]
 */
export function resolveCellarScope(user, memberships = []) {
  const active = user.activeCellarId && memberships.find((m) => m.cellarId === user.activeCellarId);
  if (active && active.cellar.ownerId !== user.id) {
    return { scopeId: active.cellar.ownerId, cellarId: active.cellarId, role: active.role, shared: true };
  }
  return { scopeId: user.id, cellarId: null, role: 'OWNER', shared: false };
}

export const canEdit = (role) => role === 'OWNER' || role === 'EDITOR';
export const canManage = (role) => role === 'OWNER';

/** O invitație se poate folosi dacă n-a fost acceptată și n-a expirat. */
export function inviteStatus(invite, now = new Date()) {
  if (!invite) return 'missing';
  if (invite.acceptedAt) return 'used';
  if (new Date(invite.expiresAt) <= now) return 'expired';
  return 'valid';
}
