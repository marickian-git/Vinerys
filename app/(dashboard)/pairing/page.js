import DishPairing from '@/components/DishPairing';

export const metadata = { title: 'Ce gătesc azi? — Vinerys' };

// Pairing invers (#105) pe tokeni: pornești de la mâncare, alegi din pivniță
export default function PairingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-bg font-body text-fg">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/3 h-[420px] w-[560px] rounded-full opacity-[var(--aura-o)] blur-[110px]" style={{ background: 'var(--aura)' }} />
      <div className="relative mx-auto flex max-w-[820px] flex-col gap-5 px-4 pt-6 pb-10 sm:px-6 lg:px-8 lg:pt-9">
        <header className="flex flex-col gap-1">
          <h1 className="font-display text-[34px] leading-none [font-weight:var(--display-weight)] lg:text-[44px]">Ce gătesc azi?</h1>
          <p className="max-w-[60ch] text-sm text-muted">
            Spune sau fotografiază ce mănânci și îți aleg sticla din pivniță: cea mai potrivită, cu prioritate pentru cele care trebuie băute curând.
          </p>
        </header>
        <DishPairing />
      </div>
    </div>
  );
}
