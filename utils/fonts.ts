import {
  Bricolage_Grotesque,
  Cormorant_Garamond,
  DM_Sans,
  Geist,
  Instrument_Sans,
  Instrument_Serif,
  Manrope,
  Onest,
} from 'next/font/google';

// Fonturile temelor (DESIGN-011), self-hosted prin next/font. Doar tema implicită (A) se preîncarcă.
// Celelalte sunt declarate prin @font-face, iar browserul le descarcă doar când tema activă le folosește.
// Opțiunile trebuie scrise literal în fiecare apel (next/font le analizează la build)
const cormorant = Cormorant_Garamond({ subsets: ['latin', 'latin-ext'], weight: ['500', '600'], variable: '--ff-cormorant', display: 'swap' });
const manrope = Manrope({ subsets: ['latin', 'latin-ext'], variable: '--ff-manrope', display: 'swap' });
const instrumentSerif = Instrument_Serif({ subsets: ['latin', 'latin-ext'], weight: '400', style: ['normal', 'italic'], variable: '--ff-instrument-serif', display: 'swap', preload: false });
const instrumentSans = Instrument_Sans({ subsets: ['latin', 'latin-ext'], variable: '--ff-instrument-sans', display: 'swap', preload: false });
const geist = Geist({ subsets: ['latin', 'latin-ext'], variable: '--ff-geist', display: 'swap', preload: false });
const onest = Onest({ subsets: ['latin', 'latin-ext'], variable: '--ff-onest', display: 'swap', preload: false });
const bricolage = Bricolage_Grotesque({ subsets: ['latin', 'latin-ext'], variable: '--ff-bricolage', display: 'swap', preload: false });
const dmSans = DM_Sans({ subsets: ['latin', 'latin-ext'], variable: '--ff-dm-sans', display: 'swap', preload: false });

export const themeFontVariables = [
  cormorant, manrope, instrumentSerif, instrumentSans, geist, onest, bricolage, dmSans,
].map((font) => font.variable).join(' ');
