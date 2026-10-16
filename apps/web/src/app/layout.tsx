import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Stellar Event Relay — webhooks with receipts',
  description:
    'Self-hosted, multi-tenant webhook delivery for Stellar payments and Soroban contract events. Signed payloads, replay, dead-letter queues, and a Postgres-native outbox.',
  metadataBase: new URL('https://github.com/OluRemiFour/stellar-event-relay'),
  openGraph: {
    title: 'Stellar Event Relay',
    description:
      'Stellar events, delivered with receipts. Signed, replayable webhooks backed by a Postgres outbox.',
    type: 'website',
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
