import { NextResponse } from 'next/server';
import prisma from '@/utils/db';
import { apiRoute } from '@/server/api';

export const GET = apiRoute('me', async (_request, { me, cellar }) => {
  const profile = await prisma.user.findUnique({
    where: { id: me.id },
    select: { id: true, name: true, email: true, emailVerified: true, image: true, role: true, cellarName: true, createdAt: true },
  });
  // Pivnița în care lucrează acum (D15): a lui sau una comună, cu rolul lui
  return NextResponse.json({ user: profile, cellar: { shared: cellar.shared, role: cellar.role, ownerName: cellar.ownerName } });
});
