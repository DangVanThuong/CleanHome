'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ProductCategoryDto, ProductDto } from '@cleanhome/contracts';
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
        title="Sản phẩm vệ sinh"
        subtitle="Dung dịch làm sạch và dụng cụ gia đình chính hãng."
        action={
          <form onSubmit={handleSearch} style={{ minWidth: '240px' }}>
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
              placeholder="Tìm sản phẩm, mã hàng..."
              aria-label="Tìm sản phẩm"
            />
          </form>
        }
      />

      <div className="ch-prod-tabs" role="group" aria-label="Lọc theo danh mục sản phẩm">
        <button
          type="button"
          className={`ch-prod-tab ${selectedCategoryId === undefined ? 'is-active' : ''}`}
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
            className={`ch-prod-tab ${selectedCategoryId === cat.id ? 'is-active' : ''}`}
            onClick={() => {
              setSelectedCategoryId(cat.id);
              setPage(1);
            }}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {loading ? (
        <Loading label="Đang tải sản phẩm..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadProducts()} />
      ) : products.length === 0 ? (
        <EmptyState
          title="Chưa có sản phẩm phù hợp"
          description="Thử từ khóa khác hoặc chọn lại danh mục."
        />
      ) : (
        <>
          <div className="ch-ed-product-grid">
            {products.map((prod) => {
              const imgUrl = prod.images?.[0]?.imageUrl;
              return (
                <article key={prod.id} className="ch-ed-product-card">
                  <Link href={`/products/${prod.id}`} className="ch-ed-product-img-wrap">
                    <img
                      src={imgUrl || '/images/product-cleaning-kit.jpg'}
                      alt={prod.name}
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallback) {
                          img.dataset.fallback = '1';
                          img.src = '/images/product-cleaning-kit.jpg';
                        }
                      }}
                    />
                  </Link>
                  <div className="ch-ed-product-info">
                    {prod.brand ? <span className="ch-ed-brand">{prod.brand}</span> : null}
                    <h3 style={{ fontSize: '1rem' }}>{prod.name}</h3>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: '4px',
                      }}
                    >
                      <span className="ch-ed-price">
                        {formatVnd(prod.basePrice)} / {prod.unitLabel}
                      </span>
                      <Link href={`/products/${prod.id}`} className="ch-ed-link">
                        Chọn mua →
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
