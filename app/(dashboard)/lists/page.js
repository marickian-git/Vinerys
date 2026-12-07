import { headers } from 'next/headers';
import ListsManager from '@/components/lists/ListsManager';
import Page from '@/components/ui/Page';
import { getLists } from '@/utils/actions';
import { auth } from '@/utils/auth';
import prisma from '@/utils/db';

export const metadata = { title: 'Liste — Vinerys' };

export default async function ListsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const [lists, wines] = await Promise.all([
    getLists(),
    prisma.wine.findMany({ where: { userId: session.user.id }, select: { id: true, name: true, vintage: true }, orderBy: { name: 'asc' } }),
  ]);
  return (
    <Page title="Liste" subtitle="Wishlist, recomandări pentru prieteni sau lista de cadouri. O listă publică are un link pe care îl poți trimite.">
      <ListsManager lists={lists} wines={wines} />
    </Page>
  );
}
