'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import {
  IconChartNoAxesCombined,
  IconClipboardList,
  IconCreditCard,
  IconLayoutDashboard,
  IconLogOut,
  IconMenu,
  IconPackage,
  IconPanelLeftClose,
  IconPanelLeftOpen,
  IconPanelsTopLeft,
  IconShoppingBag,
  IconSparkles,
  IconTags,
  IconUserRound,
  IconUsers,
  IconWarehouse,
  IconX,
} from '@/components/admin-icons';
import { AdminProtectedRoute, useAdminAuth } from '@/context/auth-context';

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
}

const NAV_GROUPS: ReadonlyArray<{ group: string; items: ReadonlyArray<NavItem> }> = [
  {
    group: 'Tổng quan & Phân tích',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: IconLayoutDashboard },
      { href: '/reports', label: 'Báo cáo', icon: IconChartNoAxesCombined },
    ],
  },
  {
    group: 'Đơn hàng & Thanh toán',
    items: [
      { href: '/orders/services', label: 'Đơn dịch vụ', icon: IconClipboardList },
      { href: '/orders/products', label: 'Đơn sản phẩm', icon: IconShoppingBag },
      { href: '/payments', label: 'Thanh toán', icon: IconCreditCard },
    ],
  },
  {
    group: 'Danh mục & Kho hàng',
    items: [
      { href: '/services', label: 'Dịch vụ', icon: IconSparkles },
      { href: '/services/categories', label: 'Danh mục dịch vụ', icon: IconPanelsTopLeft },
      { href: '/products', label: 'Sản phẩm', icon: IconPackage },
      { href: '/products/categories', label: 'Danh mục sản phẩm', icon: IconTags },
      { href: '/inventory', label: 'Kho hàng', icon: IconWarehouse },
    ],
  },
  {
    group: 'Nhân sự & Khách hàng',
    items: [
      { href: '/customers', label: 'Khách hàng', icon: IconUserRound },
      { href: '/staff', label: 'Nhân viên', icon: IconUsers },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
const COLLAPSED_KEY = 'ch_admin_sidebar_collapsed';

function isNavItemActive(pathname: string, item: NavItem): boolean {
  return (
    pathname === item.href ||
    (pathname.startsWith(`${item.href}/`) &&
      !ALL_NAV_ITEMS.some(
        (other) =>
          other.href !== item.href &&
          other.href.startsWith(`${item.href}/`) &&
          (pathname === other.href || pathname.startsWith(`${other.href}/`)),
      ))
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAdminAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(COLLAPSED_KEY) === '1') setCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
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

  const currentNav = ALL_NAV_ITEMS.find((item) => isNavItemActive(pathname, item));
  const initials = (user?.email?.split('@')[0] ?? 'AD').slice(0, 2).toUpperCase();

  const renderNav = (isCompact: boolean, onNavigate?: () => void) => (
    <nav className="ae-nav" aria-label="Điều hướng quản trị">
      {NAV_GROUPS.map((group) => (
        <div key={group.group} className="ae-nav-group">
          {!isCompact ? <span className="ae-nav-heading">{group.group}</span> : null}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`ae-nav-link ${active ? 'is-active' : ''}`}
                title={isCompact ? item.label : undefined}
                aria-label={item.label}
                onClick={onNavigate}
              >
                <span aria-hidden="true" style={{ display: 'inline-flex', flexShrink: 0 }}>
                  <Icon size={18} />
                </span>
                {!isCompact ? <span>{item.label}</span> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <AdminProtectedRoute>
      <div className="ae-shell">
        {/* Desktop Sidebar */}
        <aside className={`ae-sidebar ${collapsed ? 'is-collapsed' : ''}`}>
          <div className="ae-sidebar-head">
            <Link href="/dashboard" className="ae-brand" title="CleanHome Admin">
              <span className="ae-brand-mark" aria-hidden="true">
                CH
              </span>
              {!collapsed ? (
                <span className="ae-brand-copy">
                  <strong>CleanHome</strong>
                  <span>Admin Analytics</span>
                </span>
              ) : null}
            </Link>
            <button
              type="button"
              className="ae-icon-btn"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
              title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            >
              {collapsed ? <IconPanelLeftOpen size={17} /> : <IconPanelLeftClose size={17} />}
            </button>
          </div>
          {renderNav(collapsed)}
        </aside>

        {/* Mobile Drawer */}
        {drawerOpen ? (
          <div
            className="ae-drawer-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Menu quản trị di động"
            onClick={() => setDrawerOpen(false)}
          >
            <aside className="ae-drawer-panel" onClick={(e) => e.stopPropagation()}>
              <div className="ae-sidebar-head">
                <Link
                  href="/dashboard"
                  className="ae-brand"
                  onClick={() => setDrawerOpen(false)}
                >
                  <span className="ae-brand-mark">CH</span>
                  <span className="ae-brand-copy">
                    <strong>CleanHome</strong>
                    <span>Admin Analytics</span>
                  </span>
                </Link>
                <button
                  type="button"
                  className="ae-icon-btn"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Đóng menu"
                >
                  <IconX size={17} />
                </button>
              </div>
              {renderNav(false, () => setDrawerOpen(false))}
            </aside>
          </div>
        ) : null}

        <div className="ae-main-wrap">
          <header className="ae-topbar">
            <div className="ae-topbar-left">
              <button
                type="button"
                className="ae-icon-btn ae-mobile-trigger"
                onClick={() => setDrawerOpen(true)}
                aria-label="Mở menu quản trị"
              >
                <IconMenu size={18} />
              </button>

              <nav className="ae-breadcrumb" aria-label="Điều hướng phân cấp">
                <Link href="/dashboard">Quản trị</Link>
                <span aria-hidden="true">/</span>
                <strong>{currentNav?.label ?? 'Dashboard'}</strong>
              </nav>
            </div>

            <div className="ae-topbar-right" ref={menuRef}>
              <button
                type="button"
                className="ae-profile-btn"
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
              >
                <span className="ae-avatar">{initials}</span>
                <span
                  style={{
                    maxWidth: '170px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {user?.email ?? 'Admin'}
                </span>
              </button>

              {profileMenuOpen ? (
                <div className="ae-dropdown" role="menu">
                  <div className="ae-dropdown-head">
                    <strong>Quản trị viên (ADMIN)</strong>
                    <span>{user?.email ?? 'admin@cleanhome'}</span>
                  </div>
                  <Link
                    href="/dashboard"
                    className="ae-dropdown-item"
                    role="menuitem"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    Dashboard tổng quan
                  </Link>
                  <Link
                    href="/reports"
                    className="ae-dropdown-item"
                    role="menuitem"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    Báo cáo kinh doanh
                  </Link>
                  <Link
                    href="/inventory"
                    className="ae-dropdown-item"
                    role="menuitem"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    Quản lý kho hàng
                  </Link>
                  <button
                    type="button"
                    className="ae-dropdown-item is-danger"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void handleLogout();
                    }}
                  >
                    <IconLogOut size={15} />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              ) : null}
            </div>
          </header>

          <main className="ae-main">{children}</main>
        </div>
      </div>
    </AdminProtectedRoute>
  );
}
