'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { StaffProtectedRoute, useStaffAuth } from '@/context/auth-context';
import { STAFF_NAV_ITEMS, StaffSidebar } from '@/components/layout/staff-sidebar';
import { StaffTopbar } from '@/components/layout/staff-topbar';

const STAFF_COLLAPSED_KEY = 'ch_staff_sidebar_collapsed';

export function StaffShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useStaffAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STAFF_COLLAPSED_KEY) === '1') {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STAFF_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  return (
    <StaffProtectedRoute>
      <div className="sw-shell">
        <StaffSidebar
          pathname={pathname}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapsed}
          userEmail={user?.email}
          onLogout={() => void handleLogout()}
        />

        <div className="sw-main-col">
          <StaffTopbar
            pathname={pathname}
            userEmail={user?.email}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onLogout={() => void handleLogout()}
          />

          <main className="sw-main">{children}</main>

          <nav className="sw-bottom-nav" aria-label="Điều hướng nhanh trên di động">
            {STAFF_NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`sw-bottom-link ${active ? 'is-active' : ''}`}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {mobileMenuOpen ? (
          <div
            className="sw-drawer-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng di động"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div onClick={(e) => e.stopPropagation()}>
              <StaffSidebar
                pathname={pathname}
                collapsed={false}
                userEmail={user?.email}
                onLogout={() => void handleLogout()}
                onNavigate={() => setMobileMenuOpen(false)}
                mobile
              />
            </div>
          </div>
        ) : null}
      </div>
    </StaffProtectedRoute>
  );
}
