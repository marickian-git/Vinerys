import { getTranslations } from 'next-intl/server';
import Page from '@/components/ui/Page';
import ImportWizard from '@/components/wines/ImportWizard';

export async function generateMetadata() {
  const t = await getTranslations('import');
  return { title: t('metaTitle') };
}

export default async function ImportPage() {
  const t = await getTranslations('import');
  return (
    <Page title={t('title')} subtitle={t('subtitle')} width="wide">
      <ImportWizard />
    </Page>
  );
}
