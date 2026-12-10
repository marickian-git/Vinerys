// Harta pivniței (4.1): rafturi și locașuri, pe proprietarul pivniței (ca vinurile). Regulile sunt în utils/cellarMap.js.
import prisma from '../utils/db';
import type { CellarRack } from '@prisma/client';
import { canResize, slotLabel, validateRack } from '../utils/cellarMap';
import { forbidden, notFound } from '../utils/errors';

const wineSelect = { id: true, name: true, producer: true, vintage: true, type: true, color: true, quantity: true, status: true, drinkFrom: true, drinkUntil: true };

export async function racksFor(userId: string) {
  return prisma.cellarRack.findMany({
    where: { userId },
    include: { slots: { include: { wine: { select: wineSelect } } } },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  });
}

async function ownRack(userId: string, rackId: string) {
  const rack = await prisma.cellarRack.findUnique({ where: { id: rackId }, include: { slots: { select: { row: true, col: true } } } });
  if (!rack) throw notFound('Raftul nu a fost găsit');
  if (rack.userId !== userId) throw forbidden();
  return rack;
}

const isUniqueError = (error: any) => error?.code === 'P2002';
// Un locaș ține între 1 sticlă și câte are vinul
const clampBottles = (value: number | string | null | undefined, max: number) => Math.min(Math.max(Number.parseInt(String(value), 10) || 1, 1), Math.max(max, 1));

type RackResult = { rack?: CellarRack; error?: string };

export async function createRack(userId: string, input: unknown): Promise<RackResult> {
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
export async function updateRack(userId: string, rackId: string, input: unknown): Promise<RackResult> {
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

export async function deleteRack(userId: string, rackId: string) {
  await ownRack(userId, rackId);
  await prisma.cellarRack.delete({ where: { id: rackId } });
}

/** Pune vinul în locaș (înlocuiește ce era acolo); zona vinului devine numele raftului. */
export async function placeWine(
  userId: string,
  { rackId, row, col, wineId, bottles = 1 }: { rackId: string; row: number | string; col: number | string; wineId: string; bottles?: number | string },
  { actorId = userId } = {},
) {
  const rack = await ownRack(userId, rackId);
  const r = Number.parseInt(String(row), 10);
  const c = Number.parseInt(String(col), 10);
  if (!(r >= 0 && r < rack.rows && c >= 0 && c < rack.columns)) return { error: 'slotOutside' };
  const wine = await prisma.wine.findFirst({ where: { id: wineId, userId }, select: { id: true, quantity: true, status: true } });
  if (!wine || wine.status !== 'IN_CELLAR' || wine.quantity < 1) return { error: 'wineNotInCellar' };
  const count = clampBottles(bottles, wine.quantity);
  await prisma.$transaction([
    prisma.rackSlot.upsert({
      where: { rackId_row_col: { rackId, row: r, col: c } },
      create: { rackId, row: r, col: c, wineId, bottles: count },
      update: { wineId, bottles: count },
    }),
    prisma.wine.update({ where: { id: wineId }, data: { cellarLocation: rack.name } }),
    prisma.wineLog.create({ data: { wineId, userId, actorId, action: 'MOVED', details: { rack: rack.name, slot: slotLabel(r, c) } } }),
  ]);
  return { success: true };
}

/**
 * Mută sticla dintr-un locaș în altul (același raft sau alt raft). Dacă locașul țintă e ocupat, cele două își schimbă
 * locurile. Zona vinului devine raftul nou; mutarea intră în istoric.
 */
export async function moveSlot(
  userId: string,
  slotId: string,
  { rackId, row, col }: { rackId: string; row: number | string; col: number | string },
  { actorId = userId } = {},
) {
  const slot = await prisma.rackSlot.findUnique({ where: { id: slotId }, include: { rack: true } });
  if (!slot) throw notFound('Locașul nu a fost găsit');
  if (slot.rack.userId !== userId) throw forbidden();
  const target = await ownRack(userId, rackId);
  const r = Number.parseInt(String(row), 10);
  const c = Number.parseInt(String(col), 10);
  if (!(r >= 0 && r < target.rows && c >= 0 && c < target.columns)) return { error: 'slotOutside' };
  if (slot.rackId === rackId && slot.row === r && slot.col === c) return { success: true };
  const occupant = await prisma.rackSlot.findUnique({ where: { rackId_row_col: { rackId, row: r, col: c } } });

  await prisma.$transaction(async (tx) => {
    // Locașurile sunt unice pe (raft, rând, coloană): eliberăm întâi ținta, apoi mutăm, apoi punem ocupantul în locul vechi
    if (occupant) await tx.rackSlot.delete({ where: { id: occupant.id } });
    await tx.rackSlot.update({ where: { id: slot.id }, data: { rackId, row: r, col: c } });
    if (occupant) await tx.rackSlot.create({ data: { rackId: slot.rackId, row: slot.row, col: slot.col, wineId: occupant.wineId, bottles: occupant.bottles } });
    await tx.wine.update({ where: { id: slot.wineId }, data: { cellarLocation: target.name } });
    if (occupant && slot.rackId !== rackId) await tx.wine.update({ where: { id: occupant.wineId }, data: { cellarLocation: slot.rack.name } });
    await tx.wineLog.create({ data: { wineId: slot.wineId, userId, actorId, action: 'MOVED', details: { rack: target.name, slot: slotLabel(r, c) } } });
    if (occupant) {
      await tx.wineLog.create({ data: { wineId: occupant.wineId, userId, actorId, action: 'MOVED', details: { rack: slot.rack.name, slot: slotLabel(slot.row, slot.col) } } });
    }
  });
  return { success: true };
}

/** Câte sticle stau în locaș (raft cub / bin): între 1 și câte are vinul */
export async function setSlotBottles(userId: string, slotId: string, bottles: number | string) {
  const slot = await prisma.rackSlot.findUnique({ where: { id: slotId }, include: { rack: { select: { userId: true } }, wine: { select: { quantity: true } } } });
  if (!slot) throw notFound('Locașul nu a fost găsit');
  if (slot.rack.userId !== userId) throw forbidden();
  await prisma.rackSlot.update({ where: { id: slotId }, data: { bottles: clampBottles(bottles, slot.wine.quantity) } });
  return { success: true };
}

export async function clearSlot(userId: string, slotId: string) {
  const slot = await prisma.rackSlot.findUnique({ where: { id: slotId }, include: { rack: { select: { userId: true } } } });
  if (!slot) throw notFound('Locașul nu a fost găsit');
  if (slot.rack.userId !== userId) throw forbidden();
  await prisma.rackSlot.delete({ where: { id: slotId } });
}

/** Locașurile unui vin (pagina vinului: „Raft A · B3”). */
export async function slotsForWine(userId: string, wineId: string) {
  return prisma.rackSlot.findMany({ where: { wineId, rack: { userId } }, select: { row: true, col: true, rack: { select: { id: true, name: true } } } });
}
