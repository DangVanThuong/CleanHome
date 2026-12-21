import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Be_Vietnam_Pro } from 'next/font/google';
import { CustomerShell } from '@/components/layout/customer-shell';
import { AuthProvider } from '@/context/auth-context';
import { CartProvider } from '@/context/cart-context';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CleanHome 2.0 — Đặt dịch vụ & Sản phẩm vệ sinh tại nhà',
  description:
    'Nền tảng đặt dịch vụ vệ sinh tại nhà kết hợp mua sắm sản phẩm vệ sinh trực tuyến dành cho khách hàng.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className={beVietnamPro.className}>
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
