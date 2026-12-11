import { Inter } from "next/font/google";
import "./globals.css";
import AppShell from '@/components/nav/AppShell';
import Providers from './providers';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { currentCellarScope, currentSession } from '@/server/session';
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';
import { appPath } from '@/utils/appPath';
import { themeFontVariables } from '@/utils/fonts';
import { DEFAULT_THEME, THEME_INIT_SCRIPT } from '@/utils/themes';

const inter = Inter({ subsets: ["latin"] });

// Titlul și descrierea implicite (paginile fără titlu propriu, distribuiri) în limba utilizatorului
export async function generateMetadata() {
  const t = await getTranslations('app');
  return {
    title: t('title'),
    description: t('description'),
    manifest: appPath('/manifest.webmanifest'),
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent" as const,
      title: "Vinerys",
    },
  };
}

export const viewport = {
  themeColor: "#8b1a2e",
  width: "device-width",
  initialScale: 1,
  // Meniul plutitor stă deasupra zonei de jos a telefonului (env(safe-area-inset-bottom))
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = await getTranslations('common');
  // Pivnița activă (D15): rolul și a cui e, pentru meniu și bara „Lucrezi în pivnița X”
  // Aceleași citiri (memorate pe cerere) ca în acțiunile chemate de pagină: sesiunea și pivnița o singură dată
  const session = await currentSession();
  const scope = session?.user ? await currentCellarScope(session.user.id).catch(() => null) : null;
  const cellar = scope && { role: scope.role, shared: scope.shared, ownerName: scope.ownerName };
  return (
    // data-theme vine din cookie înainte de prima afișare (THEME_INIT_SCRIPT); fără cookie rămâne tema implicită
    <html lang={locale} data-theme={DEFAULT_THEME} className={themeFontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* PWA */}
        <link rel="manifest" href={appPath('/manifest.webmanifest')} />
        <meta name="theme-color" content="#8b1a2e" />
        <meta name="application-name" content="Vinerys" />

        {/* iOS PWA */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Vinerys" />
        <link rel="apple-touch-icon" href={appPath('/icons/icon-192.png')} />
        <link rel="apple-touch-icon" sizes="152x152" href={appPath('/icons/icon-152.png')} />
        <link rel="apple-touch-icon" sizes="144x144" href={appPath('/icons/icon-144.png')} />
        <link rel="apple-touch-icon" sizes="128x128" href={appPath('/icons/icon-128.png')} />
        <link rel="apple-touch-startup-image" href={appPath('/icons/icon-512.png')} />

        {/* Favicon */}
        <link rel="icon" type="image/png" sizes="32x32" href={appPath('/icons/icon-96.png')} />
        <link rel="icon" type="image/png" sizes="16x16" href={appPath('/icons/icon-72.png')} />

        {/* Microsoft */}
        <meta name="msapplication-TileColor" content="#8b1a2e" />
        <meta name="msapplication-TileImage" content={appPath('/icons/icon-144.png')} />
      </head>
      <body className={inter.className}>
        <a href="#continut" className="skip-link">{t('skipToContent')}</a>
        <NextIntlClientProvider>
          <Providers>
            <AppShell cellar={cellar}>{children}</AppShell>
          </Providers>
        </NextIntlClientProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}