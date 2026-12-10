// Pivnița comună (1.2 / 4.9, D15): invitații, membri, pivnița activă. Regulile sunt în utils/cellars.js.
import { randomBytes } from 'node:crypto';
import prisma from '../utils/db';
import { type CellarRole, INVITE_ROLES, INVITE_TTL_DAYS, canManage, inviteStatus, resolveCellarScope } from '../utils/cellars';
import { forbidden, notFound, validationError } from '../utils/errors';

const ownerSelect = { id: true, name: true, cellarName: true };
export const cellarTitle = (owner: { cellarName?: string | null; name?: string | null } | null | undefined) => owner?.cellarName || owner?.name || '';

/** Pivnița în care lucrează utilizatorul acum: { scopeId, cellarId, role, shared, ownerName } */
export async function cellarScopeFor(userId: string) {
  const [user, memberships] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, activeCellarId: true } }),
    prisma.cellarMember.findMany({ where: { userId }, select: { cellarId: true, role: true, cellar: { select: { ownerId: true, owner: { select: ownerSelect } } } } }),
  ]);
  const scope = resolveCellarScope(user ?? { id: userId }, memberships);
  const owner = scope.shared ? memberships.find((m) => m.cellarId === scope.cellarId)?.cellar.owner : null;
  return { ...scope, ownerName: owner ? cellarTitle(owner) : null };
}

// Rândul Cellar al proprietarului se creează la nevoie (prima invitație), deci conturile vechi nu au nevoie de migrare de date
async function ensureOwnCellar(ownerId: string) {
  return prisma.cellar.upsert({ where: { ownerId }, create: { ownerId }, update: {} });
}

export async function createInvite(ownerId: string, role: CellarRole = 'EDITOR') {
  if (!INVITE_ROLES.includes(role)) throw validationError(undefined, 'Rol invalid');
  const cellar = await ensureOwnCellar(ownerId);
  return prisma.cellarInvite.create({
    data: {
      cellarId: cellar.id,
      token: randomBytes(24).toString('base64url'),
      role,
      createdById: ownerId,
      expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
  });
}

/** Ce vede cine deschide linkul: a cui e pivnița, cu ce rol, și dacă invitația mai e valabilă. */
export async function inviteInfo(token: string) {
  const invite = await prisma.cellarInvite.findUnique({ where: { token }, include: { cellar: { select: { ownerId: true, owner: { select: ownerSelect } } } } });
  return { status: inviteStatus(invite), role: invite?.role ?? null, ownerId: invite?.cellar.ownerId ?? null, cellarName: cellarTitle(invite?.cellar.owner) };
}

export async function acceptInvite(userId: string, token: string) {
  return prisma.$transaction(async (tx) => {
    const invite = await tx.cellarInvite.findUnique({ where: { token }, include: { cellar: true } });
    const status = inviteStatus(invite);
    if (status !== 'valid' || !invite) return { error: status };
    if (invite.cellar.ownerId === userId) return { error: 'own' };
    // Folosirea e condiționată (acceptedAt null), ca două acceptări simultane să nu treacă amândouă
    const { count } = await tx.cellarInvite.updateMany({ where: { id: invite.id, acceptedAt: null }, data: { acceptedAt: new Date(), acceptedBy: userId } });
    if (!count) return { error: 'used' };
    await tx.cellarMember.upsert({
      where: { cellarId_userId: { cellarId: invite.cellarId, userId } },
      create: { cellarId: invite.cellarId, userId, role: invite.role },
      update: { role: invite.role },
    });
    await tx.user.update({ where: { id: userId }, data: { activeCellarId: invite.cellarId } });
    return { success: true, cellarId: invite.cellarId };
  });
}

/** Pivnițele utilizatorului: a lui + cele la care e membru, plus care e activă. */
export async function cellarsFor(userId: string) {
  const [scope, memberships] = await Promise.all([
    cellarScopeFor(userId),
    prisma.cellarMember.findMany({ where: { userId }, include: { cellar: { select: { owner: { select: ownerSelect } } } }, orderBy: { createdAt: 'asc' } }),
  ]);
  return {
    activeCellarId: scope.cellarId,
    shared: memberships.map((m) => ({ cellarId: m.cellarId, role: m.role, name: cellarTitle(m.cellar.owner) })),
  };
}

/** Membrii pivniței proprietarului (pentru Setări). */
export async function membersOf(ownerId: string) {
  const cellar = await prisma.cellar.findUnique({ where: { ownerId }, select: { id: true } });
  if (!cellar) return [];
  return prisma.cellarMember.findMany({
    where: { cellarId: cellar.id },
    select: { id: true, role: true, createdAt: true, user: { select: { name: true, email: true } } },
    orderBy: { createdAt: 'asc' },
  });
}

export async function removeMember(ownerId: string, memberId: string) {
  const member = await prisma.cellarMember.findUnique({ where: { id: memberId }, include: { cellar: true } });
  if (!member) throw notFound('Membrul nu a fost găsit');
  if (member.cellar.ownerId !== ownerId) throw forbidden();
  await prisma.cellarMember.delete({ where: { id: memberId } });
}

export async function leaveCellar(userId: string, cellarId: string) {
  await prisma.cellarMember.deleteMany({ where: { cellarId, userId } });
  await prisma.user.updateMany({ where: { id: userId, activeCellarId: cellarId }, data: { activeCellarId: null } });
}

/** cellarId null = pivnița proprie; altfel trebuie să fii membru. */
// cellarId null = înapoi în pivnița proprie
export async function setActiveCellar(userId: string, cellarId: string | null) {
  if (cellarId) {
    const member = await prisma.cellarMember.findUnique({ where: { cellarId_userId: { cellarId, userId } } });
    if (!member) throw forbidden();
  }
  await prisma.user.update({ where: { id: userId }, data: { activeCellarId: cellarId || null } });
}

export { canManage };
