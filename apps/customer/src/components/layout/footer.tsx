import Link from 'next/link';
import { PageContainer } from '@/components/ui';

export function Footer() {
  return (
    <footer className="ch-footer">
      <PageContainer>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            paddingBottom: '20px',
            borderBottom: '1px solid var(--ch-border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span className="ch-logo">
              <span className="ch-logo-badge">CH</span>
              <span>CleanHome</span>
            </span>
            <span style={{ fontSize: '0.85rem', color: 'var(--ch-text-muted)' }}>
              Dịch vụ vệ sinh tại nhà &amp; sản phẩm làm sạch gia đình
            </span>
          </div>

          <nav className="ch-footer-links" aria-label="Liên kết chân trang">
            <Link href="/services">Dịch vụ</Link>
            <Link href="/products">Sản phẩm</Link>
            <Link href="/booking">Đặt lịch</Link>
            <Link href="/orders/services">Đơn hàng</Link>
            <Link href="/profile">Tài khoản</Link>
          </nav>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            paddingTop: '16px',
            fontSize: '0.8125rem',
            color: 'var(--ch-text-muted)',
          }}
        >
          <span>© 2026 CleanHome</span>
          <span>Thanh toán: Tiền mặt · Chuyển khoản · VNPay</span>
        </div>
      </PageContainer>
    </footer>
  );
}
