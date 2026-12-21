import Link from 'next/link';
import { HomeLiveCatalog } from '@/components/home/home-live-catalog';
import { PageContainer } from '@/components/ui';

export default function CustomerHomePage() {
  return (
    <>
      <section className="ch-v2-hero">
        <PageContainer>
          <div className="ch-v2-hero-grid">
            <div className="ch-v2-hero-copy">
              <div className="ch-v2-trust-pill">
                <span className="ch-v2-trust-dot" />
                <span>Dịch vụ vệ sinh tại nhà · Sản phẩm làm sạch</span>
              </div>
              <h1 className="ch-v2-hero-title">
                Không gian sống sạch sẽ, <span>gọn gàng mỗi ngày</span>.
              </h1>
              <p className="ch-v2-hero-subtitle">
                Chọn gói vệ sinh phù hợp theo diện tích, đặt lịch linh hoạt mỗi ngày hoặc mua sắm
                các sản phẩm làm sạch gia đình trực tuyến.
              </p>

              <div className="ch-v2-hero-actions">
                <Link href="/booking" className="ch-btn ch-btn-primary ch-btn-lg">
                  Đặt dịch vụ ngay
                </Link>
                <Link href="/services" className="ch-btn ch-btn-secondary ch-btn-lg">
                  Xem bảng giá dịch vụ
                </Link>
              </div>

              <div className="ch-v2-trust-row">
                <div className="ch-v2-trust-item">
                  <strong>Đặt lịch linh hoạt</strong>
                  <span>Chọn gói dịch vụ &amp; tiện ích phù hợp</span>
                </div>
                <div className="ch-v2-trust-item">
                  <strong>07:00 – 21:00</strong>
                  <span>Khung giờ phục vụ hằng ngày</span>
                </div>
                <div className="ch-v2-trust-item">
                  <strong>3 phương thức</strong>
                  <span>Tiền mặt, Chuyển khoản, VNPay</span>
                </div>
              </div>
            </div>

            <div className="ch-v2-hero-media">
              <div className="ch-v2-hero-frame">
                <img
                  src="/images/hero-cleaning.jpg"
                  alt="Không gian sống sạch sẽ và ngăn nắp"
                  className="ch-v2-hero-img"
                />
                <div className="ch-v2-hero-float">
                  <span className="ch-v2-float-badge">Minh bạch chi phí</span>
                  <strong>Hiển thị rõ giá trước khi đặt</strong>
                  <p>Quản lý riêng đơn dịch vụ vệ sinh và đơn mua sản phẩm</p>
                </div>
              </div>
            </div>
          </div>

          <div className="ch-v2-quick-bar" aria-label="Lối tắt nhanh">
            <Link href="/booking" className="ch-v2-quick-card">
              <span className="ch-v2-quick-icon">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              </span>
              <div>
                <strong>Đặt lịch vệ sinh</strong>
                <span>Chọn gói &amp; giờ làm</span>
              </div>
            </Link>

            <Link href="/services" className="ch-v2-quick-card">
              <span className="ch-v2-quick-icon">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
                </svg>
              </span>
              <div>
                <strong>Bảng giá dịch vụ</strong>
                <span>Gói cơ bản &amp; chuyên sâu</span>
              </div>
            </Link>

            <Link href="/products" className="ch-v2-quick-card">
              <span className="ch-v2-quick-icon">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              </span>
              <div>
                <strong>Cửa hàng sản phẩm</strong>
                <span>Dung dịch &amp; dụng cụ sạch</span>
              </div>
            </Link>

            <Link href="/orders/services" className="ch-v2-quick-card">
              <span className="ch-v2-quick-icon">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              </span>
              <div>
                <strong>Theo dõi đơn hàng</strong>
                <span>Dịch vụ &amp; đơn sản phẩm</span>
              </div>
            </Link>
          </div>
        </PageContainer>
      </section>

      <section className="ch-v2-catalog-wrap">
        <PageContainer>
          <HomeLiveCatalog />
        </PageContainer>
      </section>

      <section className="ch-v2-promise-band">
        <PageContainer>
          <div className="ch-v2-promise-head">
            <span>Quy trình 3 bước minh bạch</span>
            <h2>Từ lúc đặt lịch đến khi hoàn tất bàn giao</h2>
          </div>
          <div className="ch-v2-promise-grid">
            <div className="ch-v2-promise-card">
              <span className="ch-v2-promise-num">01</span>
              <h3>Chọn dịch vụ hoặc sản phẩm</h3>
              <p>Xem chi tiết từng gói dịch vụ, thời lượng dự kiến và giá niêm yết rõ ràng.</p>
            </div>
            <div className="ch-v2-promise-card">
              <span className="ch-v2-promise-num">02</span>
              <h3>Chọn thời gian &amp; địa chỉ</h3>
              <p>Đặt khung giờ linh hoạt, thanh toán bằng tiền mặt, chuyển khoản hoặc VNPay.</p>
            </div>
            <div className="ch-v2-promise-card">
              <span className="ch-v2-promise-num">03</span>
              <h3>Theo dõi &amp; nghiệm thu</h3>
              <p>Quản lý riêng đơn dịch vụ vệ sinh và đơn mua sản phẩm ngay trên tài khoản.</p>
            </div>
          </div>
        </PageContainer>
      </section>
    </>
  );
}
