import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import Page from '@/components/ui/Page';
import WineForm from '@/components/wines/WineForm';
import { getWineById } from '@/utils/actions';

export async function generateMetadata() {
  const t = await getTranslations('wineForm');
  return { title: t('editMeta') };
}

export default async function EditWinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let wine;
  try {
    wine = await getWineById(id);
  } catch {
    notFound();
  }

  const t = await getTranslations('wineForm');
  return (
    <Page title={wine.name} subtitle={t('editSubtitle')}>
      <WineForm wine={wine} />
    </Page>
  );
}
