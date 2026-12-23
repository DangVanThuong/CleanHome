import Link from 'next/link';
import { PageContainer } from '@/components/ui';

export function Footer() {
  return (
    <footer className="cm-footer">
      <PageContainer>
        <div className="cm-footer-grid">
          <div>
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
            <p className="cm-footer-desc">
              Nền tảng đặt dịch vụ vệ sinh tại nhà chuyên nghiệp kết hợp cửa hàng sản phẩm làm sạch
              gia đình chính hãng.
            </p>
          </div>

          <div className="cm-footer-col">
            <h4>Dịch vụ</h4>
            <ul className="cm-footer-list">
              <li><Link href="/services">Danh sách dịch vụ</Link></li>
              <li><Link href="/booking">Đặt lịch vệ sinh</Link></li>
              <li><Link href="/orders/services">Theo dõi đơn dịch vụ</Link></li>
            </ul>
          </div>

          <div className="cm-footer-col">
            <h4>Cửa hàng</h4>
            <ul className="cm-footer-list">
              <li><Link href="/products">Sản phẩm làm sạch</Link></li>
              <li><Link href="/cart">Giỏ hàng</Link></li>
              <li><Link href="/orders/products">Đơn mua sản phẩm</Link></li>
            </ul>
          </div>

          <div className="cm-footer-col">
            <h4>Tài khoản &amp; Thanh toán</h4>
            <ul className="cm-footer-list">
              <li><Link href="/dashboard">Tổng quan tài khoản</Link></li>
              <li><Link href="/profile">Thông tin cá nhân</Link></li>
              <li><Link href="/addresses">Quản lý địa chỉ</Link></li>
            </ul>
            <div className="cm-pay-pills">
              <span className="cm-pay-pill">Tiền mặt</span>
              <span className="cm-pay-pill">Chuyển khoản</span>
              <span className="cm-pay-pill">VNPay</span>
            </div>
          </div>
        </div>

        <div className="cm-footer-bottom">
          <span>© 2026 CleanHome 2.0. Bảo lưu mọi quyền.</span>
          <span>Khung giờ phục vụ hằng ngày: 07:00 – 21:00</span>
        </div>
      </PageContainer>
    </footer>
  );
}
