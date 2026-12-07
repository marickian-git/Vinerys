import { notFound } from 'next/navigation';
import Page from '@/components/ui/Page';
import WineForm from '@/components/wines/WineForm';
import { getWineById } from '@/utils/actions';

export const metadata = { title: 'Editează vin — Vinerys' };

export default async function EditWinePage({ params }) {
  const { id } = await params;

  let wine;
  try {
    wine = await getWineById(id);
  } catch {
    notFound();
  }

  return (
    <Page title={wine.name} subtitle="Modifică detaliile vinului din pivniță.">
      <WineForm wine={wine} />
    </Page>
  );
}
