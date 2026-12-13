import type { Metadata } from 'next';
import { Space_Grotesk, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  weight: ['400', '600', '700'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://upiwrapped.app'),
  title: 'UPI Wrapped 2026: 100% Offline Spending Roast',
  description:
    'Drop your Paytm, PhonePe, Google Pay, or bank statement. Get 6 editorial Story cards & a shareable thermal receipt in 2 seconds. 100% offline in browser RAM.',
  openGraph: {
    title: 'UPI Wrapped 2026: 100% Offline Spending Roast',
    description:
      'Turn your Paytm, PhonePe, GPay, or bank statement into 6 brutal Story cards & a thermal receipt. Zero servers, zero uploads.',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'UPI Wrapped 2026 — 100% Offline Spending Roast',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'UPI Wrapped 2026: 100% Offline Spending Roast',
    description:
      'Turn your Paytm, PhonePe, GPay, or bank statement into 6 brutal Story cards & a thermal receipt. 100% offline in browser RAM.',
    images: ['/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#08090C] text-[#F5F7FA] selection:bg-[#C8FF00] selection:text-[#08090C]">
        {children}
      </body>
    </html>
  );
}
