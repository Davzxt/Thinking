import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { lingua, T } from '@/lib/lingua';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './globals.css';
import { PwaRegister } from '@/components/PwaRegister';

const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export async function generateMetadata(): Promise<Metadata> {
  await cookies(); // cada pedido no seu idioma
  return {
  metadataBase: new URL(site),
  title: { default: T('Thinking: invente a arquitetura de IA que vai superar as de hoje'), template: '%s · Thinking' },
  description:
    T('Monte arquiteturas de IA do zero, treine no seu PC com datasets liberados para uso comercial e compare seu resultado no placar da comunidade.'),
  applicationName: 'Thinking',
  appleWebApp: { capable: true, title: 'Thinking', statusBarStyle: 'default' },
  openGraph: { type: 'website', siteName: 'Thinking', locale: lingua() === 'pt' ? 'pt_BR' : 'en_US', images: ['/og.png'] },
  twitter: { card: 'summary_large_image' },
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icons/icon-192.png', sizes: '192x192' }], apple: '/icons/apple-touch-icon.png' },
  };
}

export const viewport: Viewport = {
  themeColor: '#FBF8EF',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await cookies();
  return (
    <html lang={lingua() === 'pt' ? 'pt-BR' : 'en'}>
      <body>
        <a href="#conteudo" className="sr-only">Pular para o conteúdo</a>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
