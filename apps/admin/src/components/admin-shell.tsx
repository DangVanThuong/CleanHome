'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { AdminProtectedRoute, useAdminAuth } from '@/context/auth-context';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Tổng quan' },
  { href: '/orders/services', label: 'Đơn dịch vụ' },
  { href: '/orders/products', label: 'Đơn sản phẩm' },
  { href: '/services', label: 'Dịch vụ' },
  { href: '/services/categories', label: 'Danh mục dịch vụ' },
  { href: '/products', label: 'Sản phẩm' },
  { href: '/products/categories', label: 'Danh mục sản phẩm' },
  { href: '/inventory', label: 'Kho hàng' },
  { href: '/payments', label: 'Thanh toán' },
  { href: '/staff', label: 'Nhân viên' },
  { href: '/customers', label: 'Khách hàng' },
  { href: '/reports', label: 'Báo cáo' },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAdminAuth();

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  return (
    <AdminProtectedRoute>
      <div className="ch-admin-layout">
        <aside className="ch-admin-sidebar">
          <Link href="/dashboard" className="ch-admin-brand">
            CleanHome Admin
          </Link>
          <nav className="ch-admin-nav" aria-label="Menu quản trị">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link key={item.href} href={item.href} className={active ? 'is-active' : ''}>
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="ch-admin-content-wrap">
          <header className="ch-admin-header">
            <strong style={{ fontSize: '15px', color: 'var(--ch-navy)' }}>
              Hệ thống Quản trị CleanHome 2.0
            </strong>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className="ch-muted">{user?.email}</span>
              <button
                type="button"
                className="ch-btn ch-btn-secondary"
                onClick={() => void handleLogout()}
              >
                Đăng xuất
              </button>
            </div>
          </header>
          <main className="ch-admin-main">{children}</main>
        </div>
      </div>
    </AdminProtectedRoute>
  );
}
