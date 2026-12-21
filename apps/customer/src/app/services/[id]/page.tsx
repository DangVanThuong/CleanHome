'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { CatalogServiceDto } from '@cleanhome/contracts';
import { ErrorState, Loading, PageContainer, SectionHeading } from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { catalogService } from '@/services/catalog.service';

function formatVnd(amount: string | number): string {
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
}

export default function ServiceDetailPage() {
  const params = useParams<{ id: string }>();
  const serviceId = Number(params.id);

  const [service, setService] = useState<CatalogServiceDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      setError('Mã dịch vụ không hợp lệ.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await catalogService.getServiceById(serviceId);
      setService(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Không thể tải chi tiết dịch vụ.');
    } finally {
      setLoading(false);
    }
  }, [serviceId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  if (loading) {
    return (
      <PageContainer className="ch-page-pad">
        <Loading label="Đang tải chi tiết dịch vụ..." />
      </PageContainer>
    );
  }

  if (error || !service) {
    return (
      <PageContainer className="ch-page-pad">
        <ErrorState
          message={error ?? 'Không tìm thấy dịch vụ.'}
          onRetry={() => void loadDetail()}
        />
      </PageContainer>
    );
  }

  const activePackages = (service.packages ?? []).filter((p) => p.isActive);
  const activeOptions = (service.options ?? []).filter((o) => o.isActive);

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title={service.name}
        subtitle={service.categoryName ? `Danh mục: ${service.categoryName}` : undefined}
        action={
          <Link href={`/booking?serviceId=${service.id}`} className="ch-btn ch-btn-primary">
            Đặt dịch vụ này
          </Link>
        }
      />

      <div className="ch-detail-grid">
        <div className="ch-card">
          {service.images?.[0]?.imageUrl ? (
            <img src={service.images[0].imageUrl} alt={service.name} className="ch-detail-img" />
          ) : (
            <div className="ch-detail-img ch-img-placeholder">CleanHome Service</div>
          )}
          <p className="ch-detail-desc">
            {service.description || service.shortDescription || 'Dịch vụ vệ sinh chuyên nghiệp.'}
          </p>
          <div className="ch-catalog-meta">
            <span className="ch-price-tag">
              Giá cơ bản: {formatVnd(service.basePrice)} / {service.unitLabel}
            </span>
            <span className="ch-duration-tag">
              Thời lượng cơ bản: {service.baseDurationMinutes} phút
            </span>
          </div>
        </div>

        <div className="ch-detail-side">
          <div className="ch-card">
            <h3 className="ch-sub-title">Gói dịch vụ</h3>
            {activePackages.length === 0 ? (
              <p className="ch-muted">Sử dụng gói tiêu chuẩn mặc định.</p>
            ) : (
              <ul className="ch-spec-list">
                {activePackages.map((pkg) => (
                  <li key={pkg.id} className="ch-spec-item">
                    <div>
                      <strong>{pkg.name}</strong>
                      {pkg.description ? <p className="ch-muted">{pkg.description}</p> : null}
                    </div>
                    <div className="ch-spec-right">
                      <span className="ch-price-tag">{formatVnd(pkg.price)}</span>
                      <span className="ch-muted">{pkg.durationMinutes} phút</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="ch-card">
            <h3 className="ch-sub-title">Tiện ích bổ sung</h3>
            {activeOptions.length === 0 ? (
              <p className="ch-muted">Không có tiện ích bổ sung.</p>
            ) : (
              <ul className="ch-spec-list">
                {activeOptions.map((opt) => (
                  <li key={opt.id} className="ch-spec-item">
                    <div>
                      <strong>{opt.name}</strong>
                      <p className="ch-muted">{opt.optionType}</p>
                    </div>
                    <div className="ch-spec-right">
                      <span className="ch-price-tag">+{formatVnd(opt.price)}</span>
                      <span className="ch-muted">+{opt.durationMinutes} phút</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
