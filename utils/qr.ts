// CELLAR-002: QR pe sticlă. Codul duce la /q/<wineId>, unde deschizi o sticlă cu un singur tap.
// QR-ul e per vin (D14: loturi de cumpărare, nu sticle individuale); foaia de etichete are câte unul pentru fiecare sticlă.
import QRCode from 'qrcode';
import { configuredAppURL } from './appPath';

export function bottleUrl(wineId: string, appUrl: string = configuredAppURL()): string {
  return `${appUrl}/q/${encodeURIComponent(wineId)}`;
}

// SVG inline (fără imagini externe), corecție de erori M: rezistă la etichete ușor pătate
export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, color: { dark: '#000000', light: '#ffffff' } });
}

export const MAX_LABELS = 48;
