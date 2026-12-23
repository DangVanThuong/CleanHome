'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { CatalogServiceDto } from '@cleanhome/contracts';
import { ErrorState, Loading } from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { catalogService } from '@/services/catalog.service';

function formatVnd(amount: string | number): string {
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
}

export default function ServiceDetailPage() {
  const params = useParams<{ id: string }>();
  const serviceId = Number(params.id);

  const [service, setService] = useState<CatalogServiceDto | null>(null);
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);
  const [selectedOptionIds, setSelectedOptionIds] = useState<number[]>([]);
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
      const firstPkg = (data.packages ?? []).find((p) => p.isActive);
      setSelectedPackageId(firstPkg ? firstPkg.id : null);
      setSelectedOptionIds([]);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Không thể tải chi tiết dịch vụ.');
    } finally {
      setLoading(false);
    }
  }, [serviceId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const activePackages = useMemo(
    () => (service?.packages ?? []).filter((p) => p.isActive),
    [service],
  );
  const activeOptions = useMemo(
    () => (service?.options ?? []).filter((o) => o.isActive),
    [service],
  );
  const selectedPackage = activePackages.find((p) => p.id === selectedPackageId) ?? null;

  const estimatedTotal = useMemo(() => {
    if (!service) return 0;
    const base = selectedPackage ? Number(selectedPackage.price) : Number(service.basePrice);
    const minQty = Math.max(1, Number(service.minQuantity || 1));
    const optsSum = activeOptions
      .filter((o) => selectedOptionIds.includes(o.id))
      .reduce((sum, o) => sum + Number(o.price), 0);
    return base * minQty + optsSum;
  }, [service, selectedPackage, activeOptions, selectedOptionIds]);

  const estimatedDuration = useMemo(() => {
    if (!service) return 0;
    const base = selectedPackage ? selectedPackage.durationMinutes : service.baseDurationMinutes;
    const minQty = Math.max(1, Number(service.minQuantity || 1));
    const optsDur = activeOptions
      .filter((o) => selectedOptionIds.includes(o.id))
      .reduce((sum, o) => sum + o.durationMinutes, 0);
    return Math.round(base * minQty) + optsDur;
  }, [service, selectedPackage, activeOptions, selectedOptionIds]);

  const toggleOption = (id: number) => {
    setSelectedOptionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  if (loading) {
    return (
      <div className="ch-container" style={{ padding: '48px 0' }}>
        <Loading label="Đang tải chi tiết dịch vụ..." />
      </div>
    );
  }

  if (error || !service) {
    return (
      <div className="ch-container" style={{ padding: '48px 0' }}>
        <ErrorState
          message={error ?? 'Không tìm thấy dịch vụ.'}
          onRetry={() => void loadDetail()}
        />
      </div>
    );
  }

  const bookingHref = selectedPackageId
    ? `/booking?serviceId=${service.id}&packageId=${selectedPackageId}`
    : `/booking?serviceId=${service.id}`;

  return (
    <div>
      <section className="cm-page-header">
        <div className="ch-container cm-page-header-inner">
          <div>
            <nav className="cm-breadcrumb" aria-label="Điều hướng phân cấp">
              <Link href="/">Trang chủ</Link>
              <span>/</span>
              <Link href="/services">Dịch vụ</Link>
              <span>/</span>
              <span>{service.name}</span>
            </nav>
            <h1 className="cm-sec-title">{service.name}</h1>
            <p className="cm-sec-sub">
              {service.categoryName
                ? `Danh mục: ${service.categoryName}`
                : 'Dịch vụ vệ sinh tại nhà tiêu chuẩn CleanHome'}
            </p>
          </div>
          <Link href={bookingHref} className="cm-btn cm-btn-primary">
            Đặt dịch vụ này
          </Link>
        </div>
      </section>

      <div className="ch-container" style={{ paddingBottom: '32px' }}>
        <div className="cm-detail-layout">
          {/* Left: Media, Description, Packages & Options */}
          <div style={{ display: 'grid', gap: '20px' }}>
            <div className="cm-detail-media">
              <img
                src={service.images?.[0]?.imageUrl || '/images/service-home-cleaning.jpg'}
                alt={service.name}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallback) {
                    img.dataset.fallback = '1';
                    img.src = '/images/service-home-cleaning.jpg';
                  }
                }}
              />
            </div>

            <div className="cm-card" style={{ padding: '24px' }}>
              <h2 style={{ margin: '0 0 10px', fontSize: '18px', fontWeight: 700 }}>
                Mô tả dịch vụ
              </h2>
              <p style={{ margin: 0, color: 'var(--cm-body)', fontSize: '14.5px', lineHeight: 1.7 }}>
                {service.description ||
                  service.shortDescription ||
                  'Dịch vụ vệ sinh chuyên nghiệp theo quy trình chuẩn CleanHome.'}
              </p>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '12px',
                  marginTop: '18px',
                  paddingTop: '16px',
                  borderTop: '1px solid var(--cm-border)',
                  fontSize: '13.5px',
                  color: 'var(--cm-muted)',
                }}
              >
                <span>
                  Giá cơ bản:{' '}
                  <strong className="ch-num" style={{ color: 'var(--cm-ink)' }}>
                    {formatVnd(service.basePrice)}
                  </strong>{' '}
                  / {service.unitLabel}
                </span>
                <span>·</span>
                <span>
                  Thời lượng cơ bản:{' '}
                  <strong style={{ color: 'var(--cm-ink)' }}>
                    {service.baseDurationMinutes} phút
                  </strong>
                </span>
              </div>
            </div>

            {/* Interactive Package Selector */}
            <div className="cm-card" style={{ padding: '24px' }}>
              <h2 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: 700 }}>
                Gói dịch vụ
              </h2>
              <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: 'var(--cm-muted)' }}>
                Chọn gói để ước tính chi phí và thời gian thực hiện.
              </p>

              {activePackages.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--cm-muted)', fontSize: '14px' }}>
                  Áp dụng gói tiêu chuẩn mặc định ({formatVnd(service.basePrice)} /{' '}
                  {service.unitLabel}).
                </p>
              ) : (
                <div className="cm-choice-list">
                  {activePackages.map((pkg) => {
                    const active = selectedPackageId === pkg.id;
                    return (
                      <label
                        key={pkg.id}
                        className={`cm-choice-row ${active ? 'is-active' : ''}`}
                      >
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                          <input
                            type="radio"
                            name="detail-package"
                            checked={active}
                            onChange={() => setSelectedPackageId(pkg.id)}
                            style={{ marginTop: '3px', accentColor: '#0F766E' }}
                          />
                          <div>
                            <strong style={{ display: 'block', fontSize: '14.5px' }}>
                              {pkg.name}
                            </strong>
                            {pkg.description ? (
                              <span
                                style={{
                                  display: 'block',
                                  fontSize: '13px',
                                  color: 'var(--cm-muted)',
                                  marginTop: '2px',
                                }}
                              >
                                {pkg.description}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <strong
                            className="ch-num"
                            style={{ display: 'block', color: 'var(--cm-primary)', fontSize: '15px' }}
                          >
                            {formatVnd(pkg.price)}
                          </strong>
                          <span style={{ fontSize: '12px', color: 'var(--cm-muted)' }}>
                            {pkg.durationMinutes} phút
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Interactive Add-on Options */}
            <div className="cm-card" style={{ padding: '24px' }}>
              <h2 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: 700 }}>
                Tiện ích bổ sung
              </h2>
              <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: 'var(--cm-muted)' }}>
                Tùy chọn thêm các hạng mục mở rộng khi đặt lịch.
              </p>

              {activeOptions.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--cm-muted)', fontSize: '14px' }}>
                  Dịch vụ này không có tiện ích bổ sung.
                </p>
              ) : (
                <div className="cm-choice-list">
                  {activeOptions.map((opt) => {
                    const checked = selectedOptionIds.includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        className={`cm-choice-row ${checked ? 'is-active' : ''}`}
                      >
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOption(opt.id)}
                            style={{ marginTop: '3px', accentColor: '#0F766E' }}
                          />
                          <div>
                            <strong style={{ display: 'block', fontSize: '14.5px' }}>
                              {opt.name}
                            </strong>
                            <span style={{ fontSize: '12.5px', color: 'var(--cm-muted)' }}>
                              {opt.optionType}
                            </span>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <strong
                            className="ch-num"
                            style={{ display: 'block', color: 'var(--cm-ink)', fontSize: '14px' }}
                          >
                            +{formatVnd(opt.price)}
                          </strong>
                          <span style={{ fontSize: '12px', color: 'var(--cm-muted)' }}>
                            +{opt.durationMinutes} phút
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Sticky Summary Card */}
          <aside className="cm-sticky-summary" aria-label="Tạm tính dịch vụ">
            <div>
              <span className="cm-sec-eyebrow">Ước tính chi phí</span>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>{service.name}</h2>
            </div>

            <div
              style={{
                display: 'grid',
                gap: '10px',
                fontSize: '13.5px',
                paddingTop: '12px',
                borderTop: '1px solid var(--cm-border)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'var(--cm-muted)' }}>Gói đã chọn</span>
                <strong>{selectedPackage ? selectedPackage.name : 'Tiêu chuẩn'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'var(--cm-muted)' }}>Tiện ích thêm</span>
                <strong>{selectedOptionIds.length} mục</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: 'var(--cm-muted)' }}>Thời lượng ước tính</span>
                <strong>~{estimatedDuration} phút</strong>
              </div>
            </div>

            <div
              style={{
                paddingTop: '14px',
                borderTop: '1px solid var(--cm-border)',
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ fontSize: '13.5px', color: 'var(--cm-muted)' }}>Tạm tính</span>
              <strong
                className="ch-num"
                style={{ fontSize: '24px', fontWeight: 800, color: 'var(--cm-primary)' }}
              >
                {formatVnd(estimatedTotal)}
              </strong>
            </div>

            <Link
              href={bookingHref}
              className="cm-btn cm-btn-primary cm-btn-lg"
              style={{ width: '100%' }}
            >
              Tiếp tục đặt lịch
            </Link>
            <Link
              href="/services"
              className="cm-btn cm-btn-secondary cm-btn-sm"
              style={{ width: '100%' }}
            >
              ← Quay lại danh sách dịch vụ
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
