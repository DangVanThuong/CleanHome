'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { BrandMark } from '@cleanhome/ui';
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
    group: 'TỔNG QUAN',
    items: [
      { href: '/dashboard', label: 'Tổng quan', icon: IconLayoutDashboard },
      { href: '/reports', label: 'Báo cáo', icon: IconChartNoAxesCombined },
    ],
  },
  {
    group: 'ĐƠN HÀNG',
    items: [
      { href: '/orders/services', label: 'Đơn dịch vụ', icon: IconClipboardList },
      { href: '/orders/products', label: 'Đơn sản phẩm', icon: IconShoppingBag },
      { href: '/payments', label: 'Thanh toán', icon: IconCreditCard },
    ],
  },
  {
    group: 'DANH MỤC',
    items: [
      { href: '/services', label: 'Dịch vụ', icon: IconSparkles },
      { href: '/services/categories', label: 'Danh mục dịch vụ', icon: IconPanelsTopLeft },
      { href: '/products', label: 'Sản phẩm', icon: IconPackage },
      { href: '/products/categories', label: 'Danh mục sản phẩm', icon: IconTags },
      { href: '/inventory', label: 'Kho hàng', icon: IconWarehouse },
    ],
  },
  {
    group: 'QUẢN LÝ',
    items: [
      { href: '/staff', label: 'Nhân viên', icon: IconUsers },
      { href: '/customers', label: 'Khách hàng', icon: IconUserRound },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
const COLLAPSED_KEY = 'ch_admin_sidebar_collapsed';

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAdminAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(COLLAPSED_KEY);
      if (saved === '1') setCollapsed(true);
    } catch {
      // ignore storage errors
    }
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

  const currentNav = ALL_NAV_ITEMS.find(
    (item) =>
      pathname === item.href ||
      (pathname.startsWith(`${item.href}/`) &&
        !ALL_NAV_ITEMS.some(
          (other) =>
            other.href !== item.href &&
            other.href.startsWith(`${item.href}/`) &&
            (pathname === other.href || pathname.startsWith(`${other.href}/`)),
        )),
  );

  const renderNavLinks = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav className="ch-admin-nav" aria-label="Menu quản trị">
      {NAV_GROUPS.map((group) => (
        <div key={group.group} className="ch-admin-nav-group">
          {!isCollapsed && <span className="ch-admin-nav-heading">{group.group}</span>}
          {group.items.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (pathname.startsWith(`${item.href}/`) &&
                !ALL_NAV_ITEMS.some(
                  (other) =>
                    other.href !== item.href &&
                    other.href.startsWith(`${item.href}/`) &&
                    (pathname === other.href || pathname.startsWith(`${other.href}/`)),
                ));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`ch-admin-nav-link ${active ? 'is-active' : ''} ${isCollapsed ? 'is-collapsed' : ''}`}
                title={isCollapsed ? item.label : undefined}
                aria-label={item.label}
                onClick={onNavigate}
              >
                <span className="ch-admin-nav-icon">
                  <Icon size={18} />
                </span>
                {!isCollapsed && <span className="ch-admin-nav-label">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <AdminProtectedRoute>
      <div className="ch-admin-layout">
        {/* Desktop & Tablet Sidebar */}
        <aside className={`ch-admin-sidebar ${collapsed ? 'is-collapsed' : ''}`}>
          <div className="ch-admin-sidebar-top">
            <Link
              href="/dashboard"
              className="ch-admin-brand"
              title="CleanHome Admin"
              aria-label="CleanHome Admin"
            >
              {collapsed ? (
                <span className="ch-admin-logo-mark">CH</span>
              ) : (
                <BrandMark portalLabel="Admin" inverted />
              )}
            </Link>
            <button
              type="button"
              className="ch-admin-collapse-btn"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
              title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            >
              {collapsed ? <IconPanelLeftOpen size={18} /> : <IconPanelLeftClose size={18} />}
            </button>
          </div>
          {renderNavLinks(collapsed)}
        </aside>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div
            className="ch-admin-drawer-overlay"
            role="presentation"
            onClick={() => setDrawerOpen(false)}
          >
            <aside
              className="ch-admin-drawer"
              aria-label="Điều hướng di động"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ch-admin-sidebar-top">
                <Link
                  href="/dashboard"
                  className="ch-admin-brand"
                  onClick={() => setDrawerOpen(false)}
                >
                  <span className="ch-admin-logo-mark">CH</span>
                  <span className="ch-admin-logo-text">CleanHome</span>
                </Link>
                <button
                  type="button"
                  className="ch-admin-collapse-btn"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Đóng menu"
                >
                  <IconX size={18} />
                </button>
              </div>
              {renderNavLinks(false, () => setDrawerOpen(false))}
            </aside>
          </div>
        )}

        <div className="ch-admin-content-wrap">
          <header className="ch-admin-header">
            <div className="ch-admin-header-left">
              <button
                type="button"
                className="ch-admin-hamburger"
                onClick={() => setDrawerOpen(true)}
                aria-label="Mở menu quản trị"
              >
                <IconMenu size={20} />
              </button>
              <div className="ch-admin-breadcrumb">
                <span className="ch-muted">Quản trị</span>
                <span className="ch-muted" aria-hidden="true">
                  /
                </span>
                <strong style={{ fontSize: '14px', color: 'var(--ch-text)' }}>
                  {currentNav?.label ?? 'Tổng quan'}
                </strong>
              </div>
            </div>

            <div className="ch-admin-header-right">
              <span className="ch-admin-user-email">{user?.email}</span>
              <button
                type="button"
                className="ch-btn ch-btn-secondary"
                style={{ gap: '6px' }}
                onClick={() => void handleLogout()}
              >
                <IconLogOut size={16} />
                <span>Đăng xuất</span>
              </button>
            </div>
          </header>

          <main className="ch-admin-main">{children}</main>
        </div>
      </div>
    </AdminProtectedRoute>
  );
}
