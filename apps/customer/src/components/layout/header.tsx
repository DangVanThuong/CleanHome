'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useCart } from '@/hooks/use-cart';
import { PageContainer } from '@/components/ui';

const NAV_ITEMS = [
  { href: '/', label: 'Trang chủ' },
  { href: '/services', label: 'Dịch vụ vệ sinh' },
  { href: '/products', label: 'Cửa hàng' },
  { href: '/orders/services', label: 'Đơn hàng' },
  { href: '/profile', label: 'Tài khoản' },
] as const;

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const { totalItems } = useCart();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setMobileMenuOpen(false);
    router.push(`/products?search=${encodeURIComponent(q)}`);
  };

  return (
    <header className="ch-header">
      <PageContainer className="ch-header-inner">
        <div className="ch-header-left">
          <button
            type="button"
            className="ch-mobile-toggle"
            aria-label="Mở menu điều hướng"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            ☰
          </button>
          <Link href="/" className="ch-logo">
            <span className="ch-logo-badge">CH</span>
            <span>CleanHome 2.0</span>
          </Link>
        </div>

        <nav className="ch-nav-desktop" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`ch-nav-link ${active ? 'ch-nav-link-active' : ''}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ch-header-actions">
          <form onSubmit={handleSearch} className="ch-search-form" role="search">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm dịch vụ, sản phẩm..."
              aria-label="Tìm kiếm"
              className="ch-search-input"
            />
          </form>

          <Link href="/cart" className="ch-cart-link" aria-label="Giỏ hàng">
            <span>Giỏ hàng</span>
            <span className="ch-cart-badge">{totalItems}</span>
          </Link>

          {isAuthenticated && user ? (
            <div className="ch-user-menu">
              <Link href="/dashboard" className="ch-user-email">
                {user.email}
              </Link>
              <button type="button" onClick={() => void logout()} className="ch-logout-btn">
                Đăng xuất
              </button>
            </div>
          ) : (
            <div className="ch-auth-links">
              <Link href="/login" className="ch-auth-link">
                Đăng nhập
              </Link>
              <Link href="/register" className="ch-auth-link ch-auth-link-primary">
                Đăng ký
              </Link>
            </div>
          )}
        </div>
      </PageContainer>

      {mobileMenuOpen ? (
        <div className="ch-mobile-drawer">
          <PageContainer>
            <form onSubmit={handleSearch} className="ch-mobile-search" role="search">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm dịch vụ, sản phẩm..."
                aria-label="Tìm kiếm trên di động"
                className="ch-search-input"
              />
            </form>
            <nav className="ch-nav-mobile" aria-label="Menu di động">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="ch-mobile-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </PageContainer>
        </div>
      ) : null}
    </header>
  );
}
