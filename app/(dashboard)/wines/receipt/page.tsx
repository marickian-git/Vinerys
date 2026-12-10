import { getTranslations } from 'next-intl/server';
import Page from '@/components/ui/Page';
import ReceiptScan from '@/components/wines/ReceiptScan';

export async function generateMetadata() {
  const t = await getTranslations('receipt');
  return { title: t('metaTitle') };
}

// 4.7: mai multe vinuri dintr-o poză (bon de cumpărături sau sticle una lângă alta)
export default async function ReceiptPage() {
  const t = await getTranslations('receipt');
  return (
    <Page title={t('title')} subtitle={t('subtitle')}>
      <ReceiptScan />
    </Page>
  );
}
