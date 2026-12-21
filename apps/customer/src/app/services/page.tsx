'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { CatalogCategoryDto, CatalogServiceDto } from '@cleanhome/contracts';
import { UiSearchInput } from '@cleanhome/ui';
import {
  EmptyState,
  ErrorState,
  Loading,
  PageContainer,
  Pagination,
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
        subtitle="Chọn dịch vụ phù hợp với không gian và lịch trình của bạn."
        action={
          <Link href="/booking" className="ch-btn ch-btn-primary">
            Đặt lịch ngay
          </Link>
        }
      />

      <div className="ch-svc-split">
        <aside className="ch-svc-rail" aria-label="Bộ lọc dịch vụ">
          <form onSubmit={handleSearch}>
            <UiSearchInput
              value={searchInput}
              onChange={(val) => {
                setSearchInput(val);
                if (!val) {
                  setAppliedSearch('');
                  setPage(1);
                }
              }}
              onClear={() => {
                setSearchInput('');
                setAppliedSearch('');
                setPage(1);
              }}
              placeholder="Tìm dịch vụ..."
              aria-label="Tìm dịch vụ"
            />
          </form>

          <div>
            <p
              style={{
                margin: '0 0 8px',
                fontSize: '12px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--ch-text-muted)',
              }}
            >
              Danh mục
            </p>
            <div className="ch-svc-cat-list" role="group" aria-label="Lọc theo danh mục">
              <button
                type="button"
                className={`ch-svc-cat-btn ${selectedCategoryId === undefined ? 'is-active' : ''}`}
                onClick={() => {
                  setSelectedCategoryId(undefined);
                  setPage(1);
                }}
              >
                Tất cả dịch vụ
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`ch-svc-cat-btn ${selectedCategoryId === cat.id ? 'is-active' : ''}`}
                  onClick={() => {
                    setSelectedCategoryId(cat.id);
                    setPage(1);
                  }}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div>
          {loading ? (
            <Loading label="Đang tải dịch vụ..." />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void loadServices()} />
          ) : services.length === 0 ? (
            <EmptyState
              title="Chưa có dịch vụ phù hợp"
              description="Thử từ khóa khác hoặc chọn lại danh mục."
            />
          ) : (
            <>
              <div className="ch-svc-list">
                {services.map((svc) => {
                  const imgUrl = svc.images?.[0]?.imageUrl;
                  return (
                    <article key={svc.id} className="ch-svc-row-card">
                      <img
                        src={imgUrl || '/images/service-home-cleaning.jpg'}
                        alt={svc.name}
                        className="ch-svc-row-img"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fallback) {
                            img.dataset.fallback = '1';
                            img.src = '/images/service-home-cleaning.jpg';
                          }
                        }}
                      />
                      <div className="ch-svc-row-body">
                        <span className="ch-ed-meta">
                          Thời lượng ~{svc.baseDurationMinutes} phút · Từ {formatVnd(svc.basePrice)}{' '}
                          / {svc.unitLabel}
                        </span>
                        <h3 className="ch-catalog-title" style={{ fontSize: '1.15rem' }}>
                          {svc.name}
                        </h3>
                        <p className="ch-catalog-desc">
                          {svc.shortDescription ||
                            svc.description ||
                            'Dịch vụ vệ sinh tại nhà theo quy trình chuẩn.'}
                        </p>
                        <div className="ch-catalog-actions" style={{ marginTop: '6px' }}>
                          <Link href={`/services/${svc.id}`} className="ch-btn ch-btn-secondary">
                            Xem chi tiết
                          </Link>
                          <Link
                            href={`/booking?serviceId=${svc.id}`}
                            className="ch-btn ch-btn-primary"
                          >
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
        </div>
      </div>
    </PageContainer>
  );
}
