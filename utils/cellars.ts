// Pivnița comună (1.2 / 4.9, D15): în ce pivniță lucrează utilizatorul și ce are voie să facă. Funcții pure.

export type CellarRole = 'OWNER' | 'EDITOR' | 'VIEWER';
export type InviteStatus = 'missing' | 'used' | 'expired' | 'valid';

export const CELLAR_ROLES: CellarRole[] = ['OWNER', 'EDITOR', 'VIEWER'];
export const INVITE_ROLES: CellarRole[] = ['EDITOR', 'VIEWER'];
export const INVITE_TTL_DAYS = 7;

export interface CellarMembership {
  cellarId: string;
  role: CellarRole;
  cellar: { ownerId: string };
}

export interface CellarScope {
  /** Proprietarul pivniței: vinurile, loturile, istoricul și degustările se citesc și se scriu pe el */
  scopeId: string;
  cellarId: string | null;
  role: CellarRole;
  shared: boolean;
}

/** Pivnița activă: cea aleasă (user.activeCellarId), dacă utilizatorul e încă membru; altfel a lui. */
export function resolveCellarScope(user: { id: string; activeCellarId?: string | null }, memberships: CellarMembership[] = []): CellarScope {
  const active = user.activeCellarId ? memberships.find((m) => m.cellarId === user.activeCellarId) : undefined;
  if (active && active.cellar.ownerId !== user.id) {
    return { scopeId: active.cellar.ownerId, cellarId: active.cellarId, role: active.role, shared: true };
  }
  return { scopeId: user.id, cellarId: null, role: 'OWNER', shared: false };
}

export const canEdit = (role: string | null | undefined): boolean => role === 'OWNER' || role === 'EDITOR';
export const canManage = (role: string | null | undefined): boolean => role === 'OWNER';

/** O invitație se poate folosi dacă n-a fost acceptată și n-a expirat. */
export function inviteStatus(invite: { acceptedAt?: Date | string | null; expiresAt: Date | string } | null | undefined, now = new Date()): InviteStatus {
  if (!invite) return 'missing';
  if (invite.acceptedAt) return 'used';
  if (new Date(invite.expiresAt) <= now) return 'expired';
  return 'valid';
}
