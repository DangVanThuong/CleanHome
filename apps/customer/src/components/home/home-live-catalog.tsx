'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { CatalogServiceDto, ProductDto } from '@cleanhome/contracts';
import { UiSkeleton } from '@cleanhome/ui';
import { catalogService } from '@/services/catalog.service';
import { productService } from '@/services/product.service';

function formatVnd(amount: string | number | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num) || num <= 0) return 'Liên hệ';
  return `${num.toLocaleString('vi-VN')} đ`;
}

export function HomeLiveCatalog() {
  const [services, setServices] = useState<CatalogServiceDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [svcRes, prodRes] = await Promise.all([
          catalogService.listServices({ page: 1, limit: 6 }),
          productService.listProducts({ page: 1, limit: 4 }),
        ]);
        if (!active) return;
        setServices(svcRes.items.filter((s) => s.status === 'ACTIVE').slice(0, 6));
        setProducts(prodRes.items.filter((p) => p.status === 'ACTIVE').slice(0, 4));
      } catch {
        // Bỏ qua nhẹ nhàng nếu API chưa sẵn sàng
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: '20px', marginTop: '16px' }}>
        <UiSkeleton rows={3} height={24} />
        <UiSkeleton rows={2} height={20} />
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: '64px' }}>
      {services.length > 0 ? (
        <section aria-labelledby="home-services-heading">
          <div className="ch-ed-section-head">
            <div>
              <span className="ch-ed-eyebrow">Dịch vụ vệ sinh tại nhà</span>
              <h2 id="home-services-heading" className="ch-ed-h2">
                Các gói dịch vụ phổ biến
              </h2>
            </div>
            <Link href="/services" className="ch-ed-link">
              Xem tất cả dịch vụ →
            </Link>
          </div>

          <div className="ch-v2-service-grid">
            {services.map((svc) => (
              <article key={svc.id} className="ch-v2-service-card">
                <Link href={`/services/${svc.id}`} className="ch-v2-service-thumb">
                  <img
                    src={svc.images?.[0]?.imageUrl || '/images/service-home-cleaning.jpg'}
                    alt={svc.name}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) {
                        img.dataset.fallback = '1';
                        img.src = '/images/service-home-cleaning.jpg';
                      }
                    }}
                  />
                  <span className="ch-v2-duration-pill">{svc.baseDurationMinutes} phút</span>
                </Link>
                <div className="ch-v2-service-content">
                  <div className="ch-v2-service-top">
                    <h3>
                      <Link href={`/services/${svc.id}`}>{svc.name}</Link>
                    </h3>
                    <span className="ch-v2-service-price">Từ {formatVnd(svc.basePrice)}</span>
                  </div>
                  <p className="ch-v2-service-desc">
                    {svc.shortDescription ||
                      svc.description ||
                      'Thực hiện theo quy trình chuẩn CleanHome, dụng cụ an toàn cho gia đình.'}
                  </p>
                  <div className="ch-v2-service-actions">
                    <Link
                      href={`/booking?serviceId=${svc.id}`}
                      className="ch-btn ch-btn-primary ch-btn-sm"
                    >
                      Đặt ngay
                    </Link>
                    <Link
                      href={`/services/${svc.id}`}
                      className="ch-btn ch-btn-secondary ch-btn-sm"
                    >
                      Chi tiết
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {products.length > 0 ? (
        <section aria-labelledby="home-products-heading">
          <div className="ch-ed-section-head">
            <div>
              <span className="ch-ed-eyebrow">Cửa hàng chính hãng</span>
              <h2 id="home-products-heading" className="ch-ed-h2">
                Sản phẩm vệ sinh gia đình
              </h2>
            </div>
            <Link href="/products" className="ch-ed-link">
              Xem tất cả sản phẩm →
            </Link>
          </div>

          <div className="ch-v2-product-grid">
            {products.map((prod) => (
              <Link key={prod.id} href={`/products/${prod.id}`} className="ch-v2-product-card">
                <div className="ch-v2-product-frame">
                  <img
                    src={prod.images?.[0]?.imageUrl || '/images/product-cleaning-kit.jpg'}
                    alt={prod.name}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) {
                        img.dataset.fallback = '1';
                        img.src = '/images/product-cleaning-kit.jpg';
                      }
                    }}
                  />
                </div>
                <div className="ch-v2-product-body">
                  {prod.brand ? <span className="ch-v2-product-brand">{prod.brand}</span> : null}
                  <h3>{prod.name}</h3>
                  <div className="ch-v2-product-foot">
                    <span className="ch-v2-product-price">{formatVnd(prod.basePrice)}</span>
                    <span className="ch-v2-product-cta">Xem chi tiết →</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
