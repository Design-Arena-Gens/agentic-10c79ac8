import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Video Text Overlay',
  description: 'Add text overlays to your videos and export',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-neutral-950 text-neutral-100 antialiased">
        {children}
      </body>
    </html>
  );
}
