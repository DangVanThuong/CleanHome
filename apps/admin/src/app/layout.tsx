import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'CleanHome 2.0 — Không gian Quản trị',
  description:
    'Hệ thống quản trị điều hành đơn dịch vụ vệ sinh, đơn mua sản phẩm, tồn kho và thanh toán.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
