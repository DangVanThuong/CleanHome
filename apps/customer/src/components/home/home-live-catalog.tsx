'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { CatalogCategoryDto, CatalogServiceDto, ProductDto } from '@cleanhome/contracts';
import { UiSkeleton } from '@cleanhome/ui';
import { catalogService } from '@/services/catalog.service';
import { productService } from '@/services/product.service';

function formatVnd(amount: string | number | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num) || num <= 0) return 'Liên hệ';
  return `${num.toLocaleString('vi-VN')} đ`;
}

export function HomeLiveCatalog() {
  const [categories, setCategories] = useState<CatalogCategoryDto[]>([]);
  const [services, setServices] = useState<CatalogServiceDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [catRes, svcRes, prodRes] = await Promise.allSettled([
      catalogService.listCategories(),
      catalogService.listServices({ page: 1, limit: 6 }),
      productService.listProducts({ page: 1, limit: 4 }),
    ]);

    const nextCats =
      catRes.status === 'fulfilled'
        ? catRes.value.filter((c) => c.status === 'ACTIVE').slice(0, 8)
        : [];
    const nextSvcs =
      svcRes.status === 'fulfilled'
        ? svcRes.value.items.filter((s) => s.status === 'ACTIVE').slice(0, 6)
        : [];
    const nextProds =
      prodRes.status === 'fulfilled'
        ? prodRes.value.items.filter((p) => p.status === 'ACTIVE').slice(0, 4)
        : [];

    setCategories(nextCats);
    setServices(nextSvcs);
    setProducts(nextProds);

    if (
      catRes.status === 'rejected' &&
      svcRes.status === 'rejected' &&
      prodRes.status === 'rejected'
    ) {
      setError('Không thể kết nối máy chủ để tải danh mục dịch vụ và sản phẩm.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  if (loading) {
    return (
      <section className="cm-section" aria-label="Đang tải danh mục">
        <div className="ch-container" style={{ display: 'grid', gap: '24px' }}>
          <UiSkeleton rows={2} height={26} />
          <div className="cm-svc-grid">
            <div className="cm-card" style={{ padding: '20px' }}>
              <UiSkeleton rows={4} height={20} />
            </div>
            <div className="cm-card" style={{ padding: '20px' }}>
              <UiSkeleton rows={4} height={20} />
            </div>
            <div className="cm-card" style={{ padding: '20px' }}>
              <UiSkeleton rows={4} height={20} />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="cm-section">
        <div className="ch-container">
          <div className="cm-card" style={{ padding: '32px', textAlign: 'center' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: '18px' }}>Chưa tải được dữ liệu danh mục</h2>
            <p style={{ margin: '0 0 18px', color: 'var(--cm-muted)', fontSize: '14px' }}>
              {error}
            </p>
            <button
              type="button"
              onClick={() => void loadCatalog()}
              className="cm-btn cm-btn-primary"
            >
              Thử tải lại
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      {/* 1. Service Categories */}
      {categories.length > 0 ? (
        <section className="cm-section" aria-labelledby="home-categories-heading">
          <div className="ch-container">
            <div className="cm-sec-head">
              <div>
                <h2 id="home-categories-heading" className="cm-sec-title">
                  Giải pháp làm sạch cho từng không gian
                </h2>
                <p className="cm-sec-sub">
                  Chọn nhanh nhóm dịch vụ phù hợp với nhu cầu chăm sóc ngôi nhà của bạn.
                </p>
              </div>
              <Link href="/services" className="cm-sec-link">
                Xem tất cả dịch vụ →
              </Link>
            </div>

            <div className="cm-cat-grid">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/services?categoryId=${cat.id}`}
                  className="cm-cat-card"
                >
                  <div className="cm-cat-icon" aria-hidden="true">
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
                    </svg>
                  </div>
                  <strong>{cat.name}</strong>
                  <p>
                    {cat.description || 'Khám phá các gói dịch vụ và đặt lịch trực tuyến dễ dàng.'}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 2. Featured Services */}
      <section className="cm-section cm-section--white" aria-labelledby="home-services-heading">
        <div className="ch-container">
          <div className="cm-sec-head">
            <div>
              <h2 id="home-services-heading" className="cm-sec-title">
                Đặt lịch dịch vụ tại nhà
              </h2>
              <p className="cm-sec-sub">
                Giá niêm yết rõ ràng theo đơn vị và thời lượng ước tính minh bạch.
              </p>
            </div>
            <Link href="/services" className="cm-sec-link">
              Xem danh sách đầy đủ →
            </Link>
          </div>

          {services.length === 0 ? (
            <div className="cm-card" style={{ padding: '28px', textAlign: 'center', color: 'var(--cm-muted)' }}>
              Hiện chưa có dịch vụ nào đang mở đặt lịch.
            </div>
          ) : (
            <div className="cm-svc-grid">
              {services.map((svc) => {
                const imgUrl = svc.images?.[0]?.imageUrl;
                return (
                  <article key={svc.id} className="cm-svc-card">
                    <Link href={`/services/${svc.id}`} className="cm-svc-thumb">
                      <img
                        src={imgUrl || '/images/service-home-cleaning.jpg'}
                        alt={svc.name}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fallback) {
                            img.dataset.fallback = '1';
                            img.src = '/images/service-home-cleaning.jpg';
                          }
                        }}
                      />
                      <span className="cm-duration-pill">~{svc.baseDurationMinutes} phút</span>
                    </Link>

                    <div className="cm-svc-body">
                      <div>
                        <h3>
                          <Link href={`/services/${svc.id}`}>{svc.name}</Link>
                        </h3>
                        <p className="cm-svc-desc">
                          {svc.shortDescription ||
                            svc.description ||
                            'Dịch vụ vệ sinh tại nhà theo quy trình chuẩn CleanHome.'}
                        </p>
                      </div>

                      <div className="cm-svc-foot">
                        <div className="cm-price-stack">
                          <span>Giá từ / {svc.unitLabel}</span>
                          <strong className="ch-num">{formatVnd(svc.basePrice)}</strong>
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <Link href={`/services/${svc.id}`} className="cm-btn cm-btn-secondary cm-btn-sm">
                            Chi tiết
                          </Link>
                          <Link
                            href={`/booking?serviceId=${svc.id}`}
                            className="cm-btn cm-btn-primary cm-btn-sm"
                          >
                            Đặt ngay
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 3. Featured Products */}
      <section className="cm-section" aria-labelledby="home-products-heading">
        <div className="ch-container">
          <div className="cm-sec-head">
            <div>
              <h2 id="home-products-heading" className="cm-sec-title">
                Sản phẩm vệ sinh &amp; chăm sóc nhà cửa
              </h2>
              <p className="cm-sec-sub">
                Đặt mua trực tuyến các sản phẩm làm sạch an toàn, giao tận nơi nhanh chóng.
              </p>
            </div>
            <Link href="/products" className="cm-sec-link">
              Xem toàn bộ cửa hàng →
            </Link>
          </div>

          {products.length === 0 ? (
            <div className="cm-card" style={{ padding: '28px', textAlign: 'center', color: 'var(--cm-muted)' }}>
              Hiện chưa có sản phẩm khả dụng trong cửa hàng.
            </div>
          ) : (
            <div className="cm-prod-grid">
              {products.map((prod) => {
                const imgUrl = prod.images?.[0]?.imageUrl;
                return (
                  <Link key={prod.id} href={`/products/${prod.id}`} className="cm-prod-card">
                    <div className="cm-prod-thumb">
                      <img
                        src={imgUrl || '/images/eco-product-default.png'}
                        alt={prod.name}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fallback) {
                            img.dataset.fallback = '1';
                            img.src = '/images/eco-product-default.png';
                          }
                        }}
                      />
                    </div>
                    <div className="cm-prod-body">
                      <div>
                        {prod.brand ? <span className="cm-prod-brand">{prod.brand}</span> : null}
                        <h3>{prod.name}</h3>
                      </div>
                      <div className="cm-prod-foot">
                        <span className="cm-prod-price ch-num">{formatVnd(prod.basePrice)}</span>
                        <span className="cm-prod-link">Xem chi tiết →</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
