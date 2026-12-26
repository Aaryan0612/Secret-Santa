import type { Metadata, Viewport } from 'next';
import { Cinzel, Cormorant_Garamond, Great_Vibes, EB_Garamond } from 'next/font/google';
import './globals.css';

const cinzel = Cinzel({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-display',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-royal',
  display: 'swap',
});

const greatVibes = Great_Vibes({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-calligraphy',
  display: 'swap',
});

const ebGaramond = EB_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-letter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'The Christmas Wish Vault',
  description:
    'A magical royal Christmas correspondence room for Aaryan, Manisha & Ganesh. Inscribe three wishes, seal your letter with crimson wax, and discover a Christmas surprise.',
  icons: {
    icon: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='29' fill='%23941c24'/%3E%3Ccircle cx='32' cy='32' r='21' fill='none' stroke='%23d6b676' stroke-width='2'/%3E%3Ctext x='32' y='42' text-anchor='middle' fill='%23f5e6c4' font-family='Georgia,serif' font-size='26' font-style='italic'%3EW%3C/text%3E%3C/svg%3E",
  },
};

export const viewport: Viewport = {
  themeColor: '#2B0D14',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${cormorant.variable} ${greatVibes.variable} ${ebGaramond.variable}`}
    >
      <body className="antialiased">{children}</body>
    </html>
  );
}
