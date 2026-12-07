import { FileUp } from 'lucide-react';
import Button from '@/components/ui/Button';
import Page from '@/components/ui/Page';
import VoiceAdd from '@/components/wines/VoiceAdd';
import WineForm from '@/components/wines/WineForm';

export const metadata = { title: 'Adaugă vin — Vinerys' };

export default function AddWinePage() {
  return (
    <Page
      title="Adaugă un vin"
      subtitle="Cel mai repede: fotografiezi eticheta din „Adaugă o sticlă”. Aici e formularul complet."
      action={<Button variant="secondary" size="sm" href="/wines/import" icon={<FileUp size={16} aria-hidden="true" />}>Importă din CSV</Button>}
    >
      <VoiceAdd />
      <WineForm />
    </Page>
  );
}
