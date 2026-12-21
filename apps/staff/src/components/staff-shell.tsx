'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { StaffProtectedRoute, useStaffAuth } from '@/context/auth-context';

const NAV_LINKS = [
  { href: '/dashboard', label: 'Tổng quan' },
  { href: '/jobs', label: 'Công việc' },
  { href: '/schedule', label: 'Lịch làm việc' },
  { href: '/leave-requests', label: 'Nghỉ phép' },
  { href: '/profile', label: 'Hồ sơ' },
];

export function StaffShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useStaffAuth();

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  return (
    <StaffProtectedRoute>
      <div className="ch-staff-shell">
        <header className="ch-staff-header">
          <Link href="/dashboard" className="ch-staff-brand">
            CleanHome Staff
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '13px', opacity: 0.9 }}>{user?.email}</span>
            <button
              type="button"
              className="ch-btn ch-btn-secondary"
              style={{ padding: '6px 10px', fontSize: '12px' }}
              onClick={() => void handleLogout()}
            >
              Đăng xuất
            </button>
          </div>
        </header>

        <nav className="ch-staff-nav" aria-label="Điều hướng nhân viên">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link key={item.href} href={item.href} className={active ? 'is-active' : ''}>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <main className="ch-staff-main">{children}</main>
      </div>
    </StaffProtectedRoute>
  );
}
