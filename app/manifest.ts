import { appPath } from '@/utils/appPath';

const icon = (size: number) => ({
    src: appPath(`/icons/icon-${size}.png`),
    sizes: `${size}x${size}`,
    type: 'image/png',
});

export default function manifest() {
    return {
        name: 'Vinerys - Pivnita Digitala',
        short_name: 'Vinerys',
        description: 'Gestionează-ți colecția de vinuri: ce ai, ce e de băut acum și ce se potrivește la masă.',
        start_url: appPath('/dashboard'),
        scope: appPath('/'),
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#0d0608',
        theme_color: '#8b1a2e',
        lang: 'ro',
        categories: ['food', 'lifestyle'],
        icons: [72, 96, 128, 144, 152, 192, 384, 512].map(icon),
        // Share Target (6.1): „Trimite → Vinerys” din galerie; service worker-ul primește poza și deschide /share
        share_target: {
            action: appPath('/share-target'),
            method: 'POST',
            enctype: 'multipart/form-data',
            params: { files: [{ name: 'image', accept: ['image/*'] }] },
        },
        shortcuts: [
            { name: 'Adauga vin', short_name: 'Adauga', url: appPath('/wines/add'), icons: [icon(96)] },
            { name: 'Colectia mea', short_name: 'Colectie', url: appPath('/wines'), icons: [icon(96)] },
        ],
    };
}