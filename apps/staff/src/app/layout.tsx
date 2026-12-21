import type { Metadata } from 'next';
import { Be_Vietnam_Pro, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { StaffAuthProvider } from '@/context/auth-context';
import '@cleanhome/ui/styles.css';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CleanHome 2.0 — Cổng Nhân viên Dịch vụ',
  description: 'Cổng làm việc dành cho nhân viên tiếp nhận và thực hiện dịch vụ vệ sinh tại nhà.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="vi"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} ${plusJakartaSans.className} ${beVietnamPro.className}`}
    >
      <body>
        <StaffAuthProvider>{children}</StaffAuthProvider>
      </body>
    </html>
  );
}
