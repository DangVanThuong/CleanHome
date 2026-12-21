import Link from 'next/link';
import { PageContainer } from '@/components/ui';

export default function CustomerHomePage() {
  return (
    <>
      <section className="ch-hero">
        <PageContainer>
          <div className="ch-hero-grid">
            <div className="ch-hero-copy">
              <span className="ch-hero-pill">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
                </svg>
                CleanHome 2.0 • Home Services &amp; Ecommerce
              </span>
              <h1 className="ch-hero-title">
                Không gian sống sạch sẽ,
                <br />
                chăm sóc trọn vẹn mỗi ngày
              </h1>
              <p className="ch-hero-subtitle">
                Nền tảng đặt lịch dịch vụ vệ sinh tại nhà chuyên nghiệp và cửa hàng sản phẩm tẩy rửa
                sinh học chính hãng. Minh bạch giá, đúng giờ hẹn, thanh toán an toàn.
              </p>
              <div className="ch-hero-actions">
                <Link href="/booking" className="ch-btn ch-btn-primary ch-btn-lg">
                  Đặt lịch dịch vụ ngay
                </Link>
                <Link href="/products" className="ch-btn ch-hero-secondary ch-btn-lg">
                  Khám phá cửa hàng
                </Link>
              </div>
              <div className="ch-hero-trust">
                <div className="ch-hero-trust-item">
                  <strong>Giá minh bạch</strong>
                  <span>Hệ thống xác nhận trước khi đặt</span>
                </div>
                <div className="ch-hero-trust-item">
                  <strong>Đội ngũ tận tâm</strong>
                  <span>Phân công theo kỹ năng &amp; lịch</span>
                </div>
                <div className="ch-hero-trust-item">
                  <strong>3 Phương thức</strong>
                  <span>Tiền mặt, Chuyển khoản, VNPay</span>
                </div>
              </div>
            </div>

            <div className="ch-hero-visual">
              <div className="ch-hero-showcase">
                <div className="ch-showcase-banner">
                  <img
                    src="/images/hero-cleaning.jpg"
                    alt="Không gian sống sạch sẽ tinh tươm CleanHome 2.0"
                    className="ch-showcase-img"
                  />
                </div>

                <div className="ch-hero-cards">
                  <Link href="/services" className="ch-hero-feature-card">
                    <div className="ch-feature-icon" aria-hidden="true">
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                        <polyline points="9 22 9 12 15 12 15 22" />
                      </svg>
                    </div>
                    <div>
                      <h2>Dịch vụ vệ sinh tại nhà</h2>
                      <p>Dọn theo giờ, tổng vệ sinh, giặt sofa — theo dõi tiến độ trực tiếp.</p>
                      <span className="ch-feature-cta">Xem danh sách dịch vụ →</span>
                    </div>
                  </Link>

                  <Link href="/products" className="ch-hero-feature-card">
                    <div className="ch-feature-icon ch-feature-icon-alt" aria-hidden="true">
                      <svg
                        width="22"
                        height="22"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                        <path d="M3 6h18" />
                        <path d="M16 10a4 4 0 0 1-8 0" />
                      </svg>
                    </div>
                    <div>
                      <h2>Cửa hàng sản phẩm vệ sinh</h2>
                      <p>Dung dịch sinh học, dụng cụ chuyên dụng — đặt hàng theo đúng SKU.</p>
                      <span className="ch-feature-cta">Khám phá cửa hàng →</span>
                    </div>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      <section className="ch-home-section">
        <PageContainer>
          <div className="ch-section-center">
            <h2 className="ch-section-title">Quy trình rõ ràng, hai luồng tách biệt</h2>
            <p className="ch-muted">
              Đơn đặt dịch vụ vệ sinh và đơn mua sản phẩm được quản lý riêng biệt, minh bạch từ lúc
              tạo đơn đến khi hoàn tất.
            </p>
          </div>

          <div className="ch-home-steps">
            <div className="ch-step-card">
              <span className="ch-step-num">01</span>
              <h3>Chọn dịch vụ hoặc sản phẩm</h3>
              <p>
                Lựa chọn gói dịch vụ kèm tiện ích bổ sung, hoặc chọn đúng biến thể SKU sản phẩm bạn
                cần.
              </p>
            </div>
            <div className="ch-step-card">
              <span className="ch-step-num">02</span>
              <h3>Đặt lịch &amp; thanh toán linh hoạt</h3>
              <p>
                Chọn địa chỉ đã lưu, hỗ trợ tiền mặt (COD), chuyển khoản ngân hàng và cổng VNPay.
              </p>
            </div>
            <div className="ch-step-card">
              <span className="ch-step-num">03</span>
              <h3>Theo dõi trạng thái theo thời gian thực</h3>
              <p>
                Kiểm tra nhân viên phụ trách công việc vệ sinh hoặc trạng thái xác nhận đơn hàng sản
                phẩm.
              </p>
            </div>
          </div>

          <div className="ch-home-quick-links">
            <Link href="/orders/services" className="ch-btn ch-btn-secondary">
              Tra cứu đơn dịch vụ
            </Link>
            <Link href="/orders/products" className="ch-btn ch-btn-secondary">
              Tra cứu đơn sản phẩm
            </Link>
            <Link href="/dashboard" className="ch-btn ch-btn-secondary">
              Bảng điều khiển khách hàng
            </Link>
          </div>
        </PageContainer>
      </section>
    </>
  );
}
