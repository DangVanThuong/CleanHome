'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

function resolveBreadcrumbs(pathname: string): Array<{ label: string; href?: string }> {
  if (pathname === '/dashboard') {
    return [{ label: 'Staff Workspace', href: '/dashboard' }, { label: 'Dashboard' }];
  }
  if (pathname === '/jobs') {
    return [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Công việc của tôi' }];
  }
  if (pathname.startsWith('/jobs/')) {
    return [
      { label: 'Dashboard', href: '/dashboard' },
      { label: 'Công việc của tôi', href: '/jobs' },
      { label: 'Chi tiết công việc' },
    ];
  }
  if (pathname === '/schedule') {
    return [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Lịch làm việc' }];
  }
  if (pathname === '/leave-requests') {
    return [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Đơn xin nghỉ' }];
  }
  if (pathname === '/profile') {
    return [{ label: 'Dashboard', href: '/dashboard' }, { label: 'Hồ sơ cá nhân' }];
  }
  return [{ label: 'Staff Workspace' }];
}

export function StaffTopbar({
  pathname,
  userEmail,
  onOpenMobileMenu,
  onLogout,
}: {
  pathname: string;
  userEmail?: string;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const crumbs = resolveBreadcrumbs(pathname);
  const initials = (userEmail?.split('@')[0] ?? 'NV').slice(0, 2).toUpperCase();

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sw-topbar">
      <div className="sw-topbar-left">
        <button
          type="button"
          className="sw-icon-btn sw-mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Mở menu điều hướng"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <nav className="sw-breadcrumb" aria-label="Điều hướng phân cấp">
          {crumbs.map((crumb, idx) => {
            const isLast = idx === crumbs.length - 1;
            return (
              <span key={crumb.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                {idx > 0 ? <span aria-hidden="true">/</span> : null}
                {crumb.href && !isLast ? (
                  <Link href={crumb.href}>{crumb.label}</Link>
                ) : (
                  <span className="sw-breadcrumb-current">{crumb.label}</span>
                )}
              </span>
            );
          })}
        </nav>
      </div>

      <div className="sw-topbar-right" ref={menuRef}>
        <button
          type="button"
          className="sw-profile-trigger"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span className="sw-avatar" style={{ width: '28px', height: '28px', fontSize: '11.5px' }}>
            {initials}
          </span>
          <span
            style={{
              maxWidth: '150px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {userEmail ?? 'Nhân viên'}
          </span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        {menuOpen ? (
          <div className="sw-profile-dropdown" role="menu">
            <div className="sw-dropdown-head">
              <strong>Tài khoản nhân viên</strong>
              <span>{userEmail ?? 'staff@cleanhome'}</span>
            </div>
            <Link
              href="/profile"
              className="sw-dropdown-item"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
            >
              Hồ sơ cá nhân
            </Link>
            <Link
              href="/schedule"
              className="sw-dropdown-item"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
            >
              Lịch làm việc
            </Link>
            <button
              type="button"
              className="sw-dropdown-item is-danger"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onLogout();
              }}
            >
              Đăng xuất
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
