import { Wine } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';

export const metadata = { title: 'Sommelier — Vinerys' };

// Locul din navigație e rezervat de acum; sommelierul propriu-zis vine în Faza 3 (3.2, 3.3, 3.7)
export default function SommelierPage() {
  return (
    <div className="min-h-screen bg-bg px-4 pt-8 pb-10 font-body text-fg sm:px-8 lg:pt-10">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <header className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">Pivnița ta, pe înțelesul mesei</span>
          <h1 className="font-display text-4xl leading-tight [font-weight:var(--display-weight)]">Sommelier</h1>
        </header>
        <Card variant="hero" padding="lg" className="flex flex-col items-start gap-4">
          <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-pill bg-chip text-accent">
            <Wine size={22} />
          </span>
          <h2 className="font-display text-2xl leading-tight [font-weight:var(--display-weight)]">Vine în curând</h2>
          <p className="max-w-prose text-[15px] leading-relaxed text-muted">
            Îi vei spune ce gătești, iar el îți va alege sticla potrivită din pivniță, cu prioritate pentru vinurile care
            trebuie băute curând. Va putea face și invers: pentru o sticlă, îți propune ce să gătești.
          </p>
          <Button href="/wines" variant="secondary" size="sm">Vezi pivnița</Button>
        </Card>
      </div>
    </div>
  );
}
