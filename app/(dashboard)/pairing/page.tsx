import { getTranslations } from 'next-intl/server';
import DishPairing from '@/components/DishPairing';
import Page from '@/components/ui/Page';

export async function generateMetadata() {
  const t = await getTranslations('dish');
  return { title: t('metaTitle') };
}

// Pairing invers (#105) pe tokeni: pornești de la mâncare, alegi din pivniță
export default async function PairingPage() {
  const t = await getTranslations('dish');
  return (
    <Page
      title={t('title')}
      subtitle={t('subtitle')}
    >
      <DishPairing />
    </Page>
  );
}
