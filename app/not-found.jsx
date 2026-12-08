import { getTranslations } from 'next-intl/server';
import Button from '@/components/ui/Button';
import StatusScreen from '@/components/ui/StatusScreen';

export async function generateMetadata() {
  const t = await getTranslations('status');
  return { title: t('notFoundMeta') };
}

export default async function NotFound() {
  const t = await getTranslations('status');
  return (
    <StatusScreen
      mark="404"
      title={t('notFoundTitle')}
      actions={(
        <>
          <Button href="/dashboard">{t('home')}</Button>
          <Button variant="secondary" href="/wines">{t('cellar')}</Button>
        </>
      )}
    >
      <p>{t('notFoundText')}</p>
    </StatusScreen>
  );
}
