import { FileUp } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import Button from '@/components/ui/Button';
import Page from '@/components/ui/Page';
import VoiceAdd from '@/components/wines/VoiceAdd';
import WineForm from '@/components/wines/WineForm';

export async function generateMetadata() {
  const t = await getTranslations('wineForm');
  return { title: t('addMeta') };
}

export default async function AddWinePage() {
  const t = await getTranslations('wineForm');
  return (
    <Page
      title={t('addTitle')}
      subtitle={t('addSubtitle')}
      action={<Button variant="secondary" size="sm" href="/wines/import" icon={<FileUp size={16} aria-hidden="true" />}>{t('import')}</Button>}
    >
      <VoiceAdd />
      <WineForm />
    </Page>
  );
}
