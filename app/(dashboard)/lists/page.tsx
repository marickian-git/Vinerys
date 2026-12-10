import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import ListsManager from '@/components/lists/ListsManager';
import Page from '@/components/ui/Page';
import { getLists } from '@/utils/actions';
import { auth } from '@/utils/auth';
import prisma from '@/utils/db';

export async function generateMetadata() {
  const t = await getTranslations('lists');
  return { title: t('metaTitle') };
}

export default async function ListsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/sign-in');
  const [lists, wines] = await Promise.all([
    getLists(),
    prisma.wine.findMany({ where: { userId: session.user.id }, select: { id: true, name: true, vintage: true }, orderBy: { name: 'asc' } }),
  ]);
  const t = await getTranslations('lists');
  return (
    <Page title={t('title')} subtitle={t('subtitle')}>
      <ListsManager lists={lists} wines={wines} />
    </Page>
  );
}
