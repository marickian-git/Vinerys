// Harta pivniței (4.1): rafturi și locașuri, pe proprietarul pivniței (ca vinurile). Regulile sunt în utils/cellarMap.js.
import prisma from '../utils/db';
import { canResize, slotLabel, validateRack } from '../utils/cellarMap';
import { forbidden, notFound } from '../utils/errors';

const wineSelect = { id: true, name: true, producer: true, vintage: true, type: true, color: true, quantity: true, status: true, drinkFrom: true, drinkUntil: true };

export async function racksFor(userId) {
  return prisma.cellarRack.findMany({
    where: { userId },
    include: { slots: { include: { wine: { select: wineSelect } } } },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  });
}

async function ownRack(userId, rackId) {
  const rack = await prisma.cellarRack.findUnique({ where: { id: rackId }, include: { slots: { select: { row: true, col: true } } } });
  if (!rack) throw notFound('Raftul nu a fost găsit');
  if (rack.userId !== userId) throw forbidden();
  return rack;
}

const isUniqueError = (error) => error?.code === 'P2002';

export async function createRack(userId, input) {
  const { data, error } = validateRack(input ?? {});
  if (error) return { error };
  try {
    const position = await prisma.cellarRack.count({ where: { userId } });
    return { rack: await prisma.cellarRack.create({ data: { ...data, userId, position } }) };
  } catch (err) {
    if (isUniqueError(err)) return { error: 'rackExists' };
    throw err;
  }
}

// Redenumirea mută și zona vinurilor din raft (Wine.cellarLocation), ca filtrele pe zone să rămână corecte
export async function updateRack(userId, rackId, input) {
  const rack = await ownRack(userId, rackId);
  const { data, error } = validateRack(input ?? {});
  if (error) return { error };
  if (!canResize(rack.slots, data.rows, data.columns)) return { error: 'rackTooSmall' };
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.cellarRack.update({ where: { id: rackId }, data });
      if (data.name !== rack.name) {
        await tx.wine.updateMany({ where: { userId, cellarLocation: rack.name }, data: { cellarLocation: data.name } });
      }
      return { rack: updated };
    });
  } catch (err) {
    if (isUniqueError(err)) return { error: 'rackExists' };
    throw err;
  }
}

export async function deleteRack(userId, rackId) {
  await ownRack(userId, rackId);
  await prisma.cellarRack.delete({ where: { id: rackId } });
}

/** Pune vinul în locaș (înlocuiește ce era acolo); zona vinului devine numele raftului. */
export async function placeWine(userId, { rackId, row, col, wineId }, { actorId = userId } = {}) {
  const rack = await ownRack(userId, rackId);
  const r = Number.parseInt(row, 10);
  const c = Number.parseInt(col, 10);
  if (!(r >= 0 && r < rack.rows && c >= 0 && c < rack.columns)) return { error: 'slotOutside' };
  const wine = await prisma.wine.findFirst({ where: { id: wineId, userId }, select: { id: true, quantity: true, status: true } });
  if (!wine || wine.status !== 'IN_CELLAR' || wine.quantity < 1) return { error: 'wineNotInCellar' };
  await prisma.$transaction([
    prisma.rackSlot.upsert({
      where: { rackId_row_col: { rackId, row: r, col: c } },
      create: { rackId, row: r, col: c, wineId },
      update: { wineId },
    }),
    prisma.wine.update({ where: { id: wineId }, data: { cellarLocation: rack.name } }),
    prisma.wineLog.create({ data: { wineId, userId, actorId, action: 'MOVED', details: { rack: rack.name, slot: slotLabel(r, c) } } }),
  ]);
  return { success: true };
}

export async function clearSlot(userId, slotId) {
  const slot = await prisma.rackSlot.findUnique({ where: { id: slotId }, include: { rack: { select: { userId: true } } } });
  if (!slot) throw notFound('Locașul nu a fost găsit');
  if (slot.rack.userId !== userId) throw forbidden();
  await prisma.rackSlot.delete({ where: { id: slotId } });
}

/** Locașurile unui vin (pagina vinului: „Raft A · B3”). */
export async function slotsForWine(userId, wineId) {
  return prisma.rackSlot.findMany({ where: { wineId, rack: { userId } }, select: { row: true, col: true, rack: { select: { id: true, name: true } } } });
}
