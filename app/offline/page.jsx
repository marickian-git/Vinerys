import { getTranslations } from 'next-intl/server';
import Button from '@/components/ui/Button';
import StatusScreen from '@/components/ui/StatusScreen';

export async function generateMetadata() {
  const t = await getTranslations('status');
  return { title: t('offlineMeta') };
}

export default async function OfflinePage() {
  const t = await getTranslations('status');
  return (
    <StatusScreen
      eyebrow={t('offlineEyebrow')}
      title={t('offlineTitle')}
      actions={<Button href="/dashboard">{t('retry')}</Button>}
    >
      <p>{t('offlineText')}</p>
    </StatusScreen>
  );
}
