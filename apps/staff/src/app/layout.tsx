import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'CleanHome 2.0 — Cổng Nhân viên Dịch vụ',
  description: 'Cổng làm việc dành cho nhân viên tiếp nhận và thực hiện dịch vụ vệ sinh tại nhà.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
