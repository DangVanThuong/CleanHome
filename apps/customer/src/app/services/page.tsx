'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { CatalogCategoryDto, CatalogServiceDto } from '@cleanhome/contracts';
import {
  EmptyState,
  ErrorState,
  Loading,
  PageContainer,
  Pagination,
  PrimaryButton,
  SectionHeading,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { catalogService } from '@/services/catalog.service';

function formatVnd(amount: string | number): string {
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
}

export default function ServicesPage() {
  const [categories, setCategories] = useState<CatalogCategoryDto[]>([]);
  const [services, setServices] = useState<CatalogServiceDto[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | undefined>();
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void catalogService
      .listCategories()
      .then((cats) => setCategories(cats.filter((c) => c.status === 'ACTIVE')))
      .catch(() => setCategories([]));
  }, []);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await catalogService.listServices({
        page,
        limit: 9,
        categoryId: selectedCategoryId,
        search: appliedSearch || undefined,
      });
      setServices(res.items.filter((s) => s.status === 'ACTIVE'));
      setTotalPages(Math.max(1, res.meta.totalPages));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Không thể tải danh sách dịch vụ.');
    } finally {
      setLoading(false);
    }
  }, [page, selectedCategoryId, appliedSearch]);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title="Dịch vụ vệ sinh tại nhà"
        subtitle="Chọn dịch vụ phù hợp và đặt lịch nhanh chóng theo khung giờ mong muốn."
        action={
          <Link href="/booking" className="ch-btn ch-btn-primary">
            Đặt lịch ngay
          </Link>
        }
      />

      <div className="ch-filter-bar">
        <div className="ch-chip-row" role="group" aria-label="Lọc theo danh mục">
          <button
            type="button"
            className={`ch-chip ${selectedCategoryId === undefined ? 'ch-chip-active' : ''}`}
            onClick={() => {
              setSelectedCategoryId(undefined);
              setPage(1);
            }}
          >
            Tất cả
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`ch-chip ${selectedCategoryId === cat.id ? 'ch-chip-active' : ''}`}
              onClick={() => {
                setSelectedCategoryId(cat.id);
                setPage(1);
              }}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearch} className="ch-inline-search">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm dịch vụ..."
            className="ch-form-control"
          />
          <PrimaryButton type="submit">Tìm</PrimaryButton>
        </form>
      </div>

      {loading ? (
        <Loading label="Đang tải dịch vụ..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadServices()} />
      ) : services.length === 0 ? (
        <EmptyState
          title="Không tìm thấy dịch vụ phù hợp"
          description="Thử đổi từ khóa tìm kiếm hoặc chọn danh mục khác."
        />
      ) : (
        <>
          <div className="ch-catalog-grid">
            {services.map((svc) => {
              const imgUrl = svc.images?.[0]?.imageUrl;
              return (
                <article key={svc.id} className="ch-card ch-catalog-card">
                  <img
                    src={imgUrl || '/images/service-home-cleaning.jpg'}
                    alt={svc.name}
                    className="ch-catalog-img"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) {
                        img.dataset.fallback = '1';
                        img.src = '/images/service-home-cleaning.jpg';
                      }
                    }}
                  />
                  <div className="ch-catalog-body">
                    <h3 className="ch-catalog-title">{svc.name}</h3>
                    <p className="ch-catalog-desc">
                      {svc.shortDescription || 'Dịch vụ vệ sinh chuyên nghiệp tại nhà.'}
                    </p>
                    <div className="ch-catalog-meta">
                      <span className="ch-price-tag">
                        Từ {formatVnd(svc.basePrice)} / {svc.unitLabel}
                      </span>
                      <span className="ch-duration-tag">~{svc.baseDurationMinutes} phút</span>
                    </div>
                    <div className="ch-catalog-actions">
                      <Link href={`/services/${svc.id}`} className="ch-btn ch-btn-secondary">
                        Xem chi tiết
                      </Link>
                      <Link href={`/booking?serviceId=${svc.id}`} className="ch-btn ch-btn-primary">
                        Đặt dịch vụ
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </PageContainer>
  );
}
