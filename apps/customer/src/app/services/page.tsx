'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { CatalogCategoryDto, CatalogServiceDto } from '@cleanhome/contracts';
import { UiSearchInput } from '@cleanhome/ui';
import { EmptyState, ErrorState, Loading, Pagination } from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { catalogService } from '@/services/catalog.service';

function formatVnd(amount: string | number): string {
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
}

function ServicesCatalogContent() {
  const searchParams = useSearchParams();
  const initialCategoryParam = Number(searchParams.get('categoryId') ?? '');
  const initialCategoryId =
    Number.isInteger(initialCategoryParam) && initialCategoryParam > 0
      ? initialCategoryParam
      : undefined;

  const [categories, setCategories] = useState<CatalogCategoryDto[]>([]);
  const [services, setServices] = useState<CatalogServiceDto[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | undefined>(
    initialCategoryId,
  );
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCategoryId(initialCategoryId);
    setPage(1);
  }, [initialCategoryId]);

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
        limit: 8,
        categoryId: selectedCategoryId,
        search: appliedSearch || undefined,
      });
      const active = res.items.filter((s) => s.status === 'ACTIVE');
      setServices(active);
      setTotalPages(Math.max(1, res.meta.totalPages));
      setTotalItems(res.meta.total ?? active.length);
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

  const resetFilters = () => {
    setSelectedCategoryId(undefined);
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  };

  const activeCategoryName = categories.find((c) => c.id === selectedCategoryId)?.name;

  return (
    <div>
      <section className="cm-page-header">
        <div className="ch-container cm-page-header-inner">
          <div>
            <nav className="cm-breadcrumb" aria-label="Điều hướng phân cấp">
              <Link href="/">Trang chủ</Link>
              <span>/</span>
              <span>Dịch vụ</span>
            </nav>
            <h1 className="cm-sec-title">Dịch vụ vệ sinh tại nhà</h1>
            <p className="cm-sec-sub">
              {activeCategoryName
                ? `Đang lọc theo danh mục: ${activeCategoryName}`
                : 'Chọn dịch vụ phù hợp với không gian và lịch trình của bạn.'}
            </p>
          </div>
          <Link href="/booking" className="cm-btn cm-btn-primary">
            Đặt lịch ngay
          </Link>
        </div>
      </section>

      <div className="ch-container" style={{ paddingBottom: '24px' }}>
        <div className="cm-catalog-layout">
          <aside className="cm-filter-panel" aria-label="Bộ lọc dịch vụ">
            <div>
              <p className="cm-filter-title">Tìm kiếm</p>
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
                  placeholder="Tìm tên dịch vụ..."
                  aria-label="Tìm dịch vụ"
                />
              </form>
            </div>

            <div>
              <p className="cm-filter-title">Danh mục dịch vụ</p>
              <div className="cm-filter-list" role="group" aria-label="Lọc theo danh mục">
                <button
                  type="button"
                  className={`cm-filter-item ${selectedCategoryId === undefined ? 'is-active' : ''}`}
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
                    className={`cm-filter-item ${selectedCategoryId === cat.id ? 'is-active' : ''}`}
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

            {selectedCategoryId !== undefined || appliedSearch ? (
              <button
                type="button"
                onClick={resetFilters}
                className="cm-btn cm-btn-secondary cm-btn-sm"
                style={{ width: '100%' }}
              >
                Xóa bộ lọc
              </button>
            ) : null}
          </aside>

          <div>
            {!loading && !error && services.length > 0 ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '16px',
                  fontSize: '13.5px',
                  color: 'var(--cm-muted)',
                }}
              >
                <span>
                  Hiển thị <strong style={{ color: 'var(--cm-ink)' }}>{services.length}</strong> /{' '}
                  {totalItems} dịch vụ
                </span>
                {appliedSearch ? <span>Từ khóa: &ldquo;{appliedSearch}&rdquo;</span> : null}
              </div>
            ) : null}

            {loading ? (
              <Loading label="Đang tải danh sách dịch vụ..." />
            ) : error ? (
              <ErrorState message={error} onRetry={() => void loadServices()} />
            ) : services.length === 0 ? (
              <EmptyState
                title="Chưa có dịch vụ phù hợp"
                description="Thử tìm với từ khóa khác hoặc chuyển về tất cả danh mục."
                action={
                  selectedCategoryId !== undefined || appliedSearch ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="cm-btn cm-btn-primary cm-btn-sm"
                    >
                      Xem tất cả dịch vụ
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="cm-svc-grid-2">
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
                              <Link
                                href={`/services/${svc.id}`}
                                className="cm-btn cm-btn-secondary cm-btn-sm"
                              >
                                Chi tiết
                              </Link>
                              <Link
                                href={`/booking?serviceId=${svc.id}`}
                                className="cm-btn cm-btn-primary cm-btn-sm"
                              >
                                Đặt lịch
                              </Link>
                            </div>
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
      </div>
    </div>
  );
}

export default function ServicesPage() {
  return (
    <Suspense fallback={<Loading label="Đang tải dịch vụ..." />}>
      <ServicesCatalogContent />
    </Suspense>
  );
}
