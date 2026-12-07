import Button from '@/components/ui/Button';
import StatusScreen from '@/components/ui/StatusScreen';

export const metadata = { title: '404 — Pagina nu există · Vinerys' };

export default function NotFound() {
  return (
    <StatusScreen
      mark="404"
      title="Această pagină a fost consumată"
      actions={(
        <>
          <Button href="/dashboard">Acasă</Button>
          <Button variant="secondary" href="/wines">Pivnița</Button>
        </>
      )}
    >
      <p>Pagina pe care o cauți nu există, a fost mutată sau n-a fost niciodată în pivniță.</p>
    </StatusScreen>
  );
}
