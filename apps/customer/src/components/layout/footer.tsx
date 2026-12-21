import Link from 'next/link';
import { PageContainer } from '@/components/ui';

export function Footer() {
  return (
    <footer className="ch-footer">
      <PageContainer className="ch-footer-inner">
        <div>
          <strong className="ch-footer-brand">CleanHome 2.0</strong>
          <p className="ch-footer-copy">
            Nền tảng đặt dịch vụ vệ sinh tại nhà và mua sắm sản phẩm vệ sinh chính hãng.
          </p>
        </div>
        <div className="ch-footer-links">
          <Link href="/services">Dịch vụ vệ sinh</Link>
          <Link href="/products">Cửa hàng sản phẩm</Link>
          <Link href="/orders/services">Tra cứu đơn hàng</Link>
          <Link href="/profile">Tài khoản</Link>
        </div>
      </PageContainer>
    </footer>
  );
}
