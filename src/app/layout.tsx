import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GeckoScout Agent — Grounded Solana Long-Tail Research & Risk Agent',
  description:
    'Autonomous Solana research and portfolio risk agent grounded in live CoinGecko Analyst API tools and Solana Mainnet RPC.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-obsidian text-slate-100 antialiased selection:bg-solana-green/25 selection:text-solana-green">
        {children}
      </body>
    </html>
  );
}
