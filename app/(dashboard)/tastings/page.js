import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import TastingJournal from '@/components/wines/TastingJournal';
import { getTastings } from '@/utils/actions';

export const metadata = { title: 'Jurnal de degustare — Vinerys' };

// CELLAR-003: toate degustările, cea mai nouă prima
export default async function TastingsPage() {
  const tastings = await getTastings({ limit: 300 });
  const rated = tastings.filter((t) => t.rating);
  const average = rated.length ? (rated.reduce((sum, t) => sum + t.rating, 0) / rated.length).toFixed(1) : null;
  return (
    <Page
      title="Jurnal de degustare"
      subtitle={`${tastings.length} ${tastings.length === 1 ? 'degustare' : 'degustări'}${average ? ` · rating mediu ${average}` : ''}. Adaugi una nouă din pagina vinului.`}
    >
      <Card>
        <TastingJournal tastings={tastings} showWine />
      </Card>
    </Page>
  );
}
