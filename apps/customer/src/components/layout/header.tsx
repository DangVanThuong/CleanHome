'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useCart } from '@/hooks/use-cart';
import { PageContainer } from '@/components/ui';

const NAV_ITEMS = [
  { href: '/', label: 'Trang chủ' },
  { href: '/services', label: 'Dịch vụ' },
  { href: '/products', label: 'Sản phẩm' },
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
    <>
      <div className="ch-v2-topbar">
        <PageContainer className="ch-v2-topbar-inner">
          <span>CleanHome 2.0 · Dịch vụ vệ sinh tại nhà &amp; Sản phẩm làm sạch</span>
          <span className="ch-v2-topbar-meta">
            Hỗ trợ 07:00 – 21:00 mỗi ngày · Thanh toán linh hoạt
          </span>
        </PageContainer>
      </div>

      <header className="ch-header ch-v2-header">
        <PageContainer className="ch-header-inner">
          <div className="ch-header-left">
            <button
              type="button"
              className="ch-mobile-toggle"
              aria-label="Mở menu điều hướng"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Link href="/" className="ch-logo">
              <span className="ch-logo-badge">CH</span>
              <span>CleanHome</span>
            </Link>
          </div>

          <nav className="ch-nav-desktop ch-v2-nav" aria-label="Điều hướng chính">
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
            <form onSubmit={handleSearch} className="ch-search-form ch-v2-search" role="search">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="ch-v2-search-icon"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm sản phẩm..."
                aria-label="Tìm kiếm"
                className="ch-search-input ch-v2-search-input"
              />
            </form>

            <Link href="/cart" className="ch-cart-link ch-v2-cart" aria-label="Giỏ hàng">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="8" cy="21" r="1" />
                <circle cx="19" cy="21" r="1" />
                <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
              </svg>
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
                  placeholder="Tìm sản phẩm..."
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
    </>
  );
}
