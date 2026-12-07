import DishPairing from '@/components/DishPairing';
import Page from '@/components/ui/Page';

export const metadata = { title: 'Ce gătesc azi? — Vinerys' };

// Pairing invers (#105) pe tokeni: pornești de la mâncare, alegi din pivniță
export default function PairingPage() {
  return (
    <Page
      title="Ce gătesc azi?"
      subtitle="Spune sau fotografiază ce mănânci și îți aleg sticla din pivniță: cea mai potrivită, cu prioritate pentru cele care trebuie băute curând."
    >
      <DishPairing />
    </Page>
  );
}
