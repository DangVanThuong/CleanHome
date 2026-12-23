import Link from 'next/link';
import { HomeLiveCatalog } from '@/components/home/home-live-catalog';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Chọn dịch vụ & gói phù hợp',
    desc: 'Xem trước giá niêm yết, thời lượng ước tính và tùy chọn tiện ích phù hợp.',
  },
  {
    step: '02',
    title: 'Chọn địa chỉ & khung giờ',
    desc: 'Sử dụng sổ địa chỉ đã lưu, chọn ngày và khung giờ thuận tiện trong khoảng 08:00 – 18:00.',
  },
  {
    step: '03',
    title: 'Xác nhận & theo dõi trực tuyến',
    desc: 'Theo dõi trạng thái phân công nhân viên, tiến độ thực hiện và thanh toán ngay trong mục Đơn hàng.',
  },
];

const BENEFITS = [
  {
    title: 'Chi phí minh bạch ngay khi đặt',
    desc: 'Tự động tính tạm tính theo gói dịch vụ và tiện ích đã chọn trước bước xác nhận đơn.',
  },
  {
    title: 'Quản lý đơn & lịch sử tập trung',
    desc: 'Theo dõi cả đơn dịch vụ tại nhà và đơn mua sản phẩm trong cùng một tài khoản CleanHome.',
  },
  {
    title: 'Sổ địa chỉ tiện lợi',
    desc: 'Lưu sẵn nhiều địa chỉ nhà riêng hoặc văn phòng để tái đặt lịch nhanh chóng.',
  },
  {
    title: 'Thanh toán linh hoạt',
    desc: 'Hỗ trợ thanh toán tiền mặt, chuyển khoản ngân hàng hoặc cổng thanh toán trực tuyến VNPay.',
  },
];

export default function HomePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="cm-hero" aria-labelledby="home-hero-heading">
        <div className="ch-container cm-hero-grid">
          <div>
            <h1 id="home-hero-heading" className="cm-hero-title">
              Không gian sống <span>sạch tinh tươm</span>, đặt lịch dễ dàng trong vài phút
            </h1>
            <p className="cm-hero-sub">
              Đặt dịch vụ vệ sinh tại nhà và mua sắm sản phẩm làm sạch an toàn trên cùng một nền
              tảng — quy trình rõ ràng, chi phí minh bạch và theo dõi đơn hàng trực tuyến.
            </p>

            <div className="cm-hero-actions">
              <Link href="/booking" className="cm-btn cm-btn-primary cm-btn-lg">
                Đặt lịch dịch vụ ngay
              </Link>
              <Link href="/services" className="cm-btn cm-btn-secondary cm-btn-lg">
                Khám phá dịch vụ
              </Link>
            </div>

            <div className="cm-hero-facts">
              <div className="cm-hero-fact">
                <strong>Đặt lịch 4 bước</strong>
                <span>Chọn gói, tiện ích &amp; khung giờ linh hoạt</span>
              </div>
              <div className="cm-hero-fact">
                <strong>Giá niêm yết rõ ràng</strong>
                <span>Hiển thị tạm tính trước khi xác nhận</span>
              </div>
              <div className="cm-hero-fact">
                <strong>Thanh toán đa kênh</strong>
                <span>Tiền mặt, Chuyển khoản &amp; VNPay</span>
              </div>
            </div>
          </div>

          <div className="cm-hero-media">
            <img
              src="/images/hero-living-room.png"
              alt="Không gian phòng khách sạch sẽ, sáng thoáng sau khi sử dụng dịch vụ CleanHome"
            />
            <div className="cm-hero-float">
              <div>
                <strong>Khung giờ linh hoạt mỗi ngày</strong>
                <span>4 khung giờ tiêu chuẩn từ 08:00 đến 18:00</span>
              </div>
              <Link href="/booking" className="cm-btn cm-btn-soft cm-btn-sm">
                Đặt ngay →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Live Service Categories, Featured Services & Featured Products */}
      <HomeLiveCatalog />

      {/* How It Works */}
      <section className="cm-section cm-section--white" aria-labelledby="how-it-works-heading">
        <div className="ch-container">
          <div className="cm-sec-head">
            <div>
              <h2 id="how-it-works-heading" className="cm-sec-title">
                3 bước đơn giản để bắt đầu
              </h2>
              <p className="cm-sec-sub">
                Tối ưu trải nghiệm đặt dịch vụ nhanh gọn trên cả máy tính và điện thoại.
              </p>
            </div>
          </div>

          <div className="cm-steps-grid">
            {HOW_IT_WORKS.map((item) => (
              <article key={item.step} className="cm-step-card">
                <div className="cm-step-num ch-num">{item.step}</div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="cm-section" aria-labelledby="benefits-heading">
        <div className="ch-container">
          <div className="cm-sec-head">
            <div>
              <h2 id="benefits-heading" className="cm-sec-title">
                Thiết kế cho sự an tâm và chủ động
              </h2>
              <p className="cm-sec-sub">
                Mọi thông tin về giá, địa chỉ và tiến độ đơn hàng đều minh bạch trong một tài khoản.
              </p>
            </div>
          </div>

          <div className="cm-benefits-grid">
            {BENEFITS.map((item) => (
              <article key={item.title} className="cm-benefit-card">
                <div className="cm-benefit-head">
                  <svg
                    className="cm-benefit-check"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <h3>{item.title}</h3>
                </div>
                <p>{item.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="cm-section" style={{ paddingTop: 0 }} aria-labelledby="closing-cta-heading">
        <div className="ch-container">
          <div className="cm-cta-band">
            <div>
              <h2 id="closing-cta-heading">Sẵn sàng làm mới không gian sống của bạn?</h2>
              <p>
                Chọn dịch vụ vệ sinh phù hợp hoặc đặt mua các sản phẩm làm sạch chính hãng ngay hôm
                nay.
              </p>
            </div>
            <div className="cm-cta-actions">
              <Link href="/booking" className="cm-btn cm-btn-white cm-btn-lg">
                Đặt lịch ngay
              </Link>
              <Link href="/products" className="cm-btn cm-btn-ghost-white cm-btn-lg">
                Xem sản phẩm
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
