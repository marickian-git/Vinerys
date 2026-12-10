'use client';

import { useState } from 'react';
import { Camera, Mic, RotateCcw, SlidersHorizontal, Wine } from 'lucide-react';
import { THEMES } from '@/utils/themes';
import Badge from './Badge';
import Button from './Button';
import Card from './Card';
import Chip from './Chip';
import Sheet from './Sheet';
import Tabs from './Tabs';
import TextField from './TextField';

const TYPES = [
  { value: 'all', label: 'Toate', count: 29 },
  { value: 'red', label: 'Roșu', count: 16 },
  { value: 'sparkling', label: 'Spumant', count: 7 },
  { value: 'rose', label: 'Rosé', count: 3 },
  { value: 'white', label: 'Alb', count: 2 },
];

function Section({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-display text-2xl [font-weight:var(--display-weight)]">{title}</h2>
      {children}
    </section>
  );
}

// Pagina de referință a componentelor de bază (DESIGN-011): tema se schimbă doar aici, nu se salvează
export default function DesignShowcase() {
  const [theme, setTheme] = useState(THEMES[0].id);
  const [view, setView] = useState('zones');
  const [type, setType] = useState('all');
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div
      data-theme={theme}
      className="relative min-h-screen overflow-hidden bg-bg px-4 py-8 font-body text-fg sm:px-8"
      style={{ colorScheme: 'var(--scheme)' }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/3 h-[480px] w-[560px] rounded-full blur-[110px]" style={{ background: 'var(--aura)', opacity: 'var(--aura-o)' }} />

      <div className="relative mx-auto flex max-w-5xl flex-col gap-10">
        <header className="flex flex-col gap-4">
          <div>
            <p className="text-sm text-muted">Vinerys · design system</p>
            <h1 className="font-display text-5xl leading-none [font-weight:var(--display-weight)]">Componente de bază</h1>
          </div>
          <Tabs
            label="Tema afișată"
            idPrefix="theme"
            value={theme}
            onChange={setTheme}
            options={THEMES.map((t) => ({ value: t.id, label: `${t.id.toUpperCase()} · ${t.name}` }))}
            className="max-w-3xl"
          />
          <p className="text-sm text-muted">Previzualizare locală; tema contului se alege din Setări.</p>
        </header>

        <Section title="Butoane">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Deschide sticla</Button>
            <Button variant="accent">Pune deoparte</Button>
            <Button variant="secondary">Altă sugestie</Button>
            <Button variant="ghost">Anulează</Button>
            <Button variant="secondary" iconOnly aria-label="Altă sugestie" icon={<RotateCcw size={20} />} />
            <Button loading>Se salvează</Button>
            <Button disabled>Indisponibil</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Mic</Button>
            <Button size="md">Mediu</Button>
            <Button size="lg" icon={<Wine size={20} />}>Mare, cu iconiță</Button>
          </div>
        </Section>

        <Section title="Carduri">
          <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
            <Card variant="hero" padding="lg" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>Recomandarea serii</Badge>
                <Badge tone="accent" dot>~3 luni rămase la vârf</Badge>
              </div>
              <div>
                <h3 className="font-display text-4xl leading-none [font-weight:var(--display-weight)]">Cannonau di Sardegna 2016</h3>
                <p className="mt-1 text-sm text-muted">Medusa · Sardegna, Italia · Lada de afară</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Chip>Miel la cuptor</Chip>
                <Chip>Paste cu ragù</Chip>
                <Chip>16–18°C</Chip>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button>Deschide sticla</Button>
                <Button variant="secondary">Altă sugestie</Button>
              </div>
            </Card>
            <div className="flex flex-col gap-4">
              <Card>
                <p className="font-display text-4xl leading-none text-accent [font-weight:var(--display-weight)]">14</p>
                <p className="mt-2 text-sm text-muted">sticle de băut până la finalul lui 2027</p>
              </Card>
              <Card variant="inset">
                <p className="text-sm">Card „inset”: câmpuri și zone adâncite.</p>
              </Card>
            </div>
          </div>
        </Section>

        <Section title="Chip-uri, etichete și tab-uri">
          <div role="group" aria-label="Filtrează după tip" className="flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <Chip key={t.value} selected={type === t.value} count={t.count} onClick={() => setType(t.value)}>{t.label}</Chip>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>Neutru</Badge>
            <Badge tone="accent" dot>La vârf</Badge>
            <Badge tone="urgent" dot>Trecut din 2021</Badge>
            <Badge tone="primary">Nou</Badge>
          </div>
          <Tabs
            label="Grupează pivnița"
            idPrefix="view"
            value={view}
            onChange={setView}
            options={[{ value: 'zones', label: 'Zone' }, { value: 'urgency', label: 'Urgență' }, { value: 'type', label: 'Tip' }]}
            className="max-w-sm"
          />
          <p id={`view-panel-${view}`} role="tabpanel" aria-labelledby={`view-${view}`} className="text-sm text-muted">
            Vizualizare: {view === 'zones' ? 'pe zone' : view === 'urgency' ? 'după urgență' : 'pe tip'}
          </p>
        </Section>

        <Section title="Câmpuri">
          <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
            <TextField label="Ce gătești?" placeholder="ex. sarmale, pește la grătar…" hint="Îți aleg vinul din pivnița ta" />
            <TextField label="Anul recoltei" defaultValue="2061" error="Anul nu poate fi în viitor" />
            <TextField label="Notițe de degustare" multiline placeholder="Fructe negre, tanini moi…" className="sm:col-span-2" />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" iconOnly aria-label="Fotografiază mâncarea" icon={<Camera size={20} />} />
            <Button variant="accent" iconOnly aria-label="Spune cu vocea" icon={<Mic size={20} />} />
          </div>
        </Section>

        <Section title="Sheet (panou)">
          <div>
            <Button variant="secondary" icon={<SlidersHorizontal size={18} />} onClick={() => setSheetOpen(true)}>Filtre</Button>
          </div>
          <Sheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            title="Filtre"
            description="Pe telefon urcă de jos, pe ecran lat apare în dreapta."
            footer={(
              <>
                <Button variant="ghost" onClick={() => setType('all')}>Resetează</Button>
                <Button fullWidth onClick={() => setSheetOpen(false)}>Arată 29 de sticle</Button>
              </>
            )}
          >
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold">Tip</p>
                <div className="flex flex-wrap gap-2">
                  {TYPES.map((t) => (
                    <Chip key={t.value} selected={type === t.value} count={t.count} onClick={() => setType(t.value)}>{t.label}</Chip>
                  ))}
                </div>
              </div>
              <TextField label="Regiune" placeholder="ex. Dealu Mare" />
            </div>
          </Sheet>
        </Section>
      </div>
    </div>
  );
}
