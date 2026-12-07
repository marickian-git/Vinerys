import Page from '@/components/ui/Page';
import ImportWizard from '@/components/wines/ImportWizard';

export const metadata = { title: 'Import CSV — Vinerys' };

export default function ImportPage() {
  return (
    <Page title="Import din CSV" subtitle="Exportul din Vivino, CellarTracker sau orice tabel. Vezi rezultatul înainte să importi; duplicatele sunt sărite." width="wide">
      <ImportWizard />
    </Page>
  );
}
