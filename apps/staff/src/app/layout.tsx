import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { StaffAuthProvider } from '@/context/auth-context';
import '@cleanhome/ui/styles.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'CleanHome 2.0 — Cổng Nhân viên Dịch vụ',
  description: 'Cổng làm việc dành cho nhân viên tiếp nhận và thực hiện dịch vụ vệ sinh tại nhà.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body>
        <StaffAuthProvider>{children}</StaffAuthProvider>
      </body>
    </html>
  );
}
