import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CustomerShell } from '@/components/layout/customer-shell';
import { AuthProvider } from '@/context/auth-context';
import { CartProvider } from '@/context/cart-context';
import '@cleanhome/ui/styles.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'CleanHome 2.0 — Đặt dịch vụ & Sản phẩm vệ sinh tại nhà',
  description:
    'Nền tảng đặt dịch vụ vệ sinh tại nhà kết hợp mua sắm sản phẩm vệ sinh trực tuyến dành cho khách hàng.',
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
        <AuthProvider>
          <CartProvider>
            <CustomerShell>{children}</CustomerShell>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
