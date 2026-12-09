import { NextResponse } from 'next/server';
import { apiRoute, readJson } from '@/server/api';
import { deleteWineForUser, getWineForUser, updateWineForUser } from '@/server/wines';
import { lotsForWine } from '@/server/lots';
import { WineInputSchema } from '@/schemas/wine';

export const GET = apiRoute('wine', async (_request, { user, params }) => {
  const wine = await getWineForUser(user.id, params.id);
  // Loturile de cumpărare (#30): de unde, când, cu cât și câte sticle au rămas din fiecare
  return NextResponse.json({ wine, lots: await lotsForWine(user.id, wine.id) });
});

// PATCH: doar câmpurile trimise se schimbă (fără valori implicite peste cele existente)
export const PATCH = apiRoute('wine', async (request, { user, params }) => {
  const raw = await request.clone().json().catch(() => ({}));
  const body = await readJson(request, WineInputSchema.partial());
  const data = Object.fromEntries(Object.entries(body).filter(([key]) => key in raw));
  const wine = await updateWineForUser(user.id, params.id, data, { actorId: user.actorId });
  return NextResponse.json({ wine });
}, { write: true });

export const DELETE = apiRoute('wine', async (_request, { user, params }) => {
  await deleteWineForUser(user.id, params.id, { actorId: user.actorId });
  return new NextResponse(null, { status: 204 });
}, { write: true });
