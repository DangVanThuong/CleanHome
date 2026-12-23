'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

export interface StaffNavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: ReactNode;
}

export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    shortLabel: 'Tổng quan',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </svg>
    ),
  },
  {
    href: '/jobs',
    label: 'Công việc của tôi',
    shortLabel: 'Công việc',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
  {
    href: '/schedule',
    label: 'Lịch làm việc',
    shortLabel: 'Lịch làm',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
    ),
  },
  {
    href: '/leave-requests',
    label: 'Đơn xin nghỉ',
    shortLabel: 'Nghỉ phép',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    ),
  },
  {
    href: '/profile',
    label: 'Hồ sơ cá nhân',
    shortLabel: 'Hồ sơ',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
];

function getInitials(email: string | undefined): string {
  if (!email) return 'NV';
  const name = email.split('@')[0] ?? 'NV';
  return name.slice(0, 2).toUpperCase();
}

export function StaffSidebar({
  pathname,
  collapsed,
  onToggleCollapse,
  userEmail,
  onLogout,
  onNavigate,
  mobile = false,
}: {
  pathname: string;
  collapsed: boolean;
  onToggleCollapse?: () => void;
  userEmail?: string;
  onLogout: () => void;
  onNavigate?: () => void;
  mobile?: boolean;
}) {
  const isCompact = !mobile && collapsed;

  return (
    <aside
      className={mobile ? 'sw-drawer-panel' : `sw-sidebar ${isCompact ? 'is-collapsed' : ''}`}
      aria-label="Thanh điều hướng nhân viên"
    >
      <div className="sw-sidebar-head">
        <Link href="/dashboard" className="sw-brand" onClick={onNavigate} title="CleanHome Staff">
          <span className="sw-brand-mark" aria-hidden="true">
            CH
          </span>
          {!isCompact ? (
            <span className="sw-brand-title">
              <strong>CleanHome</strong>
              <span>Staff Workspace</span>
            </span>
          ) : null}
        </Link>

        {!mobile && onToggleCollapse ? (
          <button
            type="button"
            className="sw-icon-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M9 3v18" />
            </svg>
          </button>
        ) : null}

        {mobile && onNavigate ? (
          <button
            type="button"
            className="sw-icon-btn"
            onClick={onNavigate}
            aria-label="Đóng menu"
          >
            ×
          </button>
        ) : null}
      </div>

      <nav className="sw-sidebar-nav" aria-label="Menu chính nhân viên">
        {!isCompact ? <span className="sw-nav-section-label">Không gian làm việc</span> : null}
        {STAFF_NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={isCompact ? item.label : undefined}
              className={`sw-nav-link ${active ? 'is-active' : ''}`}
            >
              <span aria-hidden="true">{item.icon}</span>
              {!isCompact ? <span>{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="sw-sidebar-foot">
        <div className="sw-user-chip">
          <span className="sw-avatar" aria-hidden="true">
            {getInitials(userEmail)}
          </span>
          {!isCompact ? (
            <div className="sw-user-meta">
              <strong>Nhân viên hiện trường</strong>
              <span title={userEmail}>{userEmail ?? 'staff@cleanhome'}</span>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          className="sw-btn sw-btn-secondary sw-btn-sm sw-btn-block"
          onClick={onLogout}
          title="Đăng xuất"
        >
          {isCompact ? '→' : 'Đăng xuất'}
        </button>
      </div>
    </aside>
  );
}
