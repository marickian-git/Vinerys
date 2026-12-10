import { getTranslations } from 'next-intl/server';
import Page from '@/components/ui/Page';
import ShareReceiver from '@/components/nav/ShareReceiver';

export async function generateMetadata() {
  const t = await getTranslations('share');
  return { title: t('metaTitle') };
}

// Share Target (6.1): poza trimisă din galerie → etichetă sau bon
export default async function SharePage() {
  const t = await getTranslations('share');
  return (
    <Page title={t('title')} subtitle={t('subtitle')}>
      <ShareReceiver />
    </Page>
  );
}
