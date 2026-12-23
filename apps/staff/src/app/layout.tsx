import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { StaffAuthProvider } from '@/context/auth-context';
import '@cleanhome/ui/styles.css';
import './globals.css';
import './staff-workspace.css';

export const metadata: Metadata = {
  title: 'CleanHome 2.0 — Cổng Nhân viên Hiện trường',
  description: 'Không gian làm việc cho nhân viên dịch vụ vệ sinh tại nhà CleanHome 2.0.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;600;700&display=swap"
        />
      </head>
      <body>
        <StaffAuthProvider>{children}</StaffAuthProvider>
      </body>
    </html>
  );
}
