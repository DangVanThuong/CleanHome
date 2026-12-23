'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useCart } from '@/hooks/use-cart';
import { PageContainer } from '@/components/ui';

const NAV_ITEMS = [
  { href: '/', label: 'Trang chủ' },
  { href: '/services', label: 'Dịch vụ' },
  { href: '/products', label: 'Sản phẩm' },
  { href: '/orders/services', label: 'Đơn hàng' },
] as const;

export function Header() {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();
  const { totalItems } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="cm-header">
      <PageContainer className="cm-header-inner">
        <div className="cm-header-left">
          <button
            type="button"
            className="ch-mobile-toggle"
            aria-label="Mở menu điều hướng"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <Link href="/" className="cm-logo">
            <span className="cm-logo-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
              </svg>
            </span>
            <span className="cm-logo-text">
              Clean<span>Home</span>
            </span>
          </Link>
        </div>

        <nav className="cm-nav" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : item.href === '/orders/services'
                  ? pathname.startsWith('/orders')
                  : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`cm-nav-link ${active ? 'is-active' : ''}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="cm-header-right">
          <Link href="/cart" className="cm-cart-btn" aria-label="Giỏ hàng">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="8" cy="21" r="1" />
              <circle cx="19" cy="21" r="1" />
              <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
            </svg>
            {totalItems > 0 ? <span className="cm-cart-badge">{totalItems}</span> : null}
          </Link>

          {isAuthenticated && user ? (
            <div className="cm-account-group">
              <Link href="/dashboard" className="cm-text-link" title={user.email}>
                Tài khoản
              </Link>
              <button type="button" onClick={() => void logout()} className="cm-logout-btn">
                Đăng xuất
              </button>
            </div>
          ) : (
            <div className="cm-account-group">
              <Link href="/login" className="cm-text-link">
                Đăng nhập
              </Link>
            </div>
          )}

          <Link href="/booking" className="cm-btn cm-btn-primary">
            Đặt lịch ngay
          </Link>
        </div>
      </PageContainer>

      {mobileMenuOpen ? (
        <div className="cm-mobile-menu">
          <PageContainer>
            <nav className="cm-mobile-nav" aria-label="Menu di động">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="cm-mobile-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
              {isAuthenticated && user ? (
                <>
                  <Link href="/dashboard" className="cm-mobile-link" onClick={() => setMobileMenuOpen(false)}>
                    Tổng quan tài khoản
                  </Link>
                  <Link href="/profile" className="cm-mobile-link" onClick={() => setMobileMenuOpen(false)}>
                    Hồ sơ cá nhân
                  </Link>
                  <Link href="/addresses" className="cm-mobile-link" onClick={() => setMobileMenuOpen(false)}>
                    Sổ địa chỉ
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/login" className="cm-mobile-link" onClick={() => setMobileMenuOpen(false)}>
                    Đăng nhập
                  </Link>
                  <Link href="/register" className="cm-mobile-link" onClick={() => setMobileMenuOpen(false)}>
                    Đăng ký tài khoản
                  </Link>
                </>
              )}
            </nav>
          </PageContainer>
        </div>
      ) : null}
    </header>
  );
}
