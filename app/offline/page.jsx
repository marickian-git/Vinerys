import Button from '@/components/ui/Button';
import StatusScreen from '@/components/ui/StatusScreen';

export const metadata = { title: 'Offline · Vinerys' };

export default function OfflinePage() {
  return (
    <StatusScreen
      eyebrow="Fără conexiune"
      title="Pivnița e deconectată"
      actions={<Button href="/dashboard">Încearcă din nou</Button>}
    >
      <p>Nu există conexiune la internet în acest moment. Verifică rețeaua și încearcă din nou.</p>
    </StatusScreen>
  );
}
