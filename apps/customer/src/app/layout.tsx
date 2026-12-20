import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'CleanHome 2.0 — Đặt dịch vụ & Sản phẩm vệ sinh tại nhà',
  description:
    'Nền tảng đặt dịch vụ vệ sinh tại nhà kết hợp mua sắm sản phẩm vệ sinh trực tuyến dành cho khách hàng.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
