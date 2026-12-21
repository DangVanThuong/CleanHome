'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { BrandMark } from '@cleanhome/ui';
import { StaffProtectedRoute, useStaffAuth } from '@/context/auth-context';

const NAV_LINKS = [
  {
    href: '/dashboard',
    label: 'Tổng quan',
    shortLabel: 'Tổng quan',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </svg>
    ),
  },
  {
    href: '/jobs',
    label: 'Công việc',
    shortLabel: 'Việc làm',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
  {
    href: '/schedule',
    label: 'Lịch làm việc',
    shortLabel: 'Lịch',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
    ),
  },
  {
    href: '/leave-requests',
    label: 'Nghỉ phép',
    shortLabel: 'Nghỉ phép',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M12 8v4l3 3" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    ),
  },
  {
    href: '/profile',
    label: 'Hồ sơ',
    shortLabel: 'Hồ sơ',
    icon: (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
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
      <div className="ch-staff-v2-layout">
        {/* Desktop Left Rail (Linear/Todoist style) */}
        <aside className="ch-staff-v2-rail">
          <div className="ch-staff-v2-rail-top">
            <Link href="/dashboard" className="ch-staff-brand">
              <BrandMark portalLabel="Staff" />
            </Link>
          </div>

          <nav className="ch-staff-v2-rail-nav" aria-label="Điều hướng nhân viên">
            <span className="ch-staff-v2-rail-label">CÔNG VIỆC HẰNG NGÀY</span>
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`ch-staff-v2-rail-link ${active ? 'is-active' : ''}`}
                >
                  <span className="ch-staff-v2-rail-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="ch-staff-v2-rail-foot">
            <div className="ch-staff-v2-user-box">
              <span className="ch-staff-v2-user-dot" />
              <span className="ch-staff-v2-user-mail" title={user?.email ?? ''}>
                {user?.email ?? 'Nhân viên'}
              </span>
            </div>
            <button
              type="button"
              className="ch-btn ch-btn-secondary ch-staff-v2-logout-btn"
              onClick={() => void handleLogout()}
            >
              Đăng xuất
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="ch-staff-v2-content">
          {/* Mobile Compact Top Header */}
          <header className="ch-staff-v2-mobile-header">
            <Link href="/dashboard" className="ch-staff-brand">
              <BrandMark portalLabel="Staff" />
            </Link>
            <button
              type="button"
              className="ch-btn ch-btn-secondary"
              style={{ minHeight: '34px', padding: '5px 10px', fontSize: '12.5px' }}
              onClick={() => void handleLogout()}
            >
              Đăng xuất
            </button>
          </header>

          <main className="ch-staff-v2-main">{children}</main>

          {/* Mobile Fixed Bottom Tab Bar */}
          <nav className="ch-staff-v2-bottom-nav" aria-label="Điều hướng di động nhân viên">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`ch-staff-v2-bottom-link ${active ? 'is-active' : ''}`}
                >
                  {item.icon}
                  <span>{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </StaffProtectedRoute>
  );
}
