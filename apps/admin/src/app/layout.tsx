import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminAuthProvider } from '@/context/auth-context';
import '@cleanhome/ui/styles.css';
import './globals.css';
import './admin-enterprise.css';

export const metadata: Metadata = {
  title: 'CleanHome 2.0 — Enterprise Admin & Business Analytics',
  description:
    'Hệ thống quản trị điều hành kinh doanh, đơn dịch vụ, đơn sản phẩm, kho hàng và phân tích doanh thu CleanHome 2.0.',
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
        <AdminAuthProvider>{children}</AdminAuthProvider>
      </body>
    </html>
  );
}
