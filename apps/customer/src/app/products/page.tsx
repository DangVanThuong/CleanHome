'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ProductCategoryDto, ProductDto } from '@cleanhome/contracts';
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
import { productService } from '@/services/product.service';

function formatVnd(amount: string | number): string {
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
}

function ProductsCatalogContent() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get('search') ?? '';

  const [categories, setCategories] = useState<ProductCategoryDto[]>([]);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | undefined>();
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void productService
      .listCategories()
      .then((cats) => setCategories(cats.filter((c) => c.status === 'ACTIVE')))
      .catch(() => setCategories([]));
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await productService.listProducts({
        page,
        limit: 9,
        categoryId: selectedCategoryId,
        search: appliedSearch || undefined,
      });
      setProducts(res.items.filter((p) => p.status === 'ACTIVE'));
      setTotalPages(Math.max(1, res.meta.totalPages));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Không thể tải danh sách sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, [page, selectedCategoryId, appliedSearch]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title="Cửa hàng sản phẩm vệ sinh"
        subtitle="Sản phẩm tẩy rửa sinh học và dụng cụ vệ sinh chính hãng CleanHome."
        action={
          <Link href="/cart" className="ch-btn ch-btn-secondary">
            Xem giỏ hàng
          </Link>
        }
      />

      <div className="ch-filter-bar">
        <div className="ch-chip-row" role="group" aria-label="Lọc theo danh mục sản phẩm">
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
            placeholder="Tìm sản phẩm, SKU..."
            className="ch-form-control"
          />
          <PrimaryButton type="submit">Tìm</PrimaryButton>
        </form>
      </div>

      {loading ? (
        <Loading label="Đang tải sản phẩm..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadProducts()} />
      ) : products.length === 0 ? (
        <EmptyState
          title="Không tìm thấy sản phẩm phù hợp"
          description="Thử đổi từ khóa tìm kiếm hoặc chọn danh mục khác."
        />
      ) : (
        <>
          <div className="ch-catalog-grid">
            {products.map((prod) => {
              const imgUrl = prod.images?.[0]?.imageUrl;
              return (
                <article key={prod.id} className="ch-card ch-catalog-card">
                  <img
                    src={imgUrl || '/images/product-cleaning-kit.jpg'}
                    alt={prod.name}
                    className="ch-catalog-img"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) {
                        img.dataset.fallback = '1';
                        img.src = '/images/product-cleaning-kit.jpg';
                      }
                    }}
                  />
                  <div className="ch-catalog-body">
                    <h3 className="ch-catalog-title">{prod.name}</h3>
                    <p className="ch-catalog-desc">
                      {prod.shortDescription || 'Sản phẩm vệ sinh chất lượng cao.'}
                    </p>
                    <div className="ch-catalog-meta">
                      <span className="ch-price-tag">
                        {formatVnd(prod.basePrice)} / {prod.unitLabel}
                      </span>
                      {prod.brand ? <span className="ch-muted">{prod.brand}</span> : null}
                    </div>
                    <div className="ch-catalog-actions">
                      <Link
                        href={`/products/${prod.id}`}
                        className="ch-btn ch-btn-primary ch-btn-full"
                      >
                        Xem chi tiết &amp; Chọn phân loại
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

export default function ProductsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProductsCatalogContent />
    </Suspense>
  );
}
