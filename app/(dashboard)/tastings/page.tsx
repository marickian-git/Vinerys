import { getFormatter, getTranslations } from 'next-intl/server';
import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import TastingJournal from '@/components/wines/TastingJournal';
import { getTastings } from '@/utils/actions';

export async function generateMetadata() {
  const t = await getTranslations('tastings');
  return { title: t('metaTitle') };
}

// CELLAR-003: toate degustările, cea mai nouă prima
export default async function TastingsPage() {
  const tastings = await getTastings({ limit: 300 });
  const rated = tastings.flatMap((t) => (t.rating ? [t.rating] : []));
  const average = rated.length ? rated.reduce((sum, rating) => sum + rating, 0) / rated.length : null;
  const t = await getTranslations('tastings');
  const format = await getFormatter();
  return (
    <Page
      title={t('title')}
      subtitle={t('subtitle', { count: tastings.length, average: average ? format.number(average, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : 'none' })}
    >
      <Card>
        <TastingJournal tastings={tastings} showWine />
      </Card>
    </Page>
  );
}
