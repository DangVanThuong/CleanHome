import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Be_Vietnam_Pro, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { CustomerShell } from '@/components/layout/customer-shell';
import { AuthProvider } from '@/context/auth-context';
import { CartProvider } from '@/context/cart-context';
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
  title: 'CleanHome 2.0 — Đặt dịch vụ & Sản phẩm vệ sinh tại nhà',
  description:
    'Nền tảng đặt dịch vụ vệ sinh tại nhà kết hợp mua sắm sản phẩm vệ sinh trực tuyến dành cho khách hàng.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="vi"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} ${plusJakartaSans.className} ${beVietnamPro.className}`}
    >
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
