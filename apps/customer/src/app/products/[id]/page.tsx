'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { ProductDto, ProductVariantDto } from '@cleanhome/contracts';
import { ErrorState, Loading, PageContainer, PrimaryButton, SectionHeading } from '@/components/ui';
import { useCart } from '@/hooks/use-cart';
import { ApiClientError } from '@/lib/api-error';
import { productService } from '@/services/product.service';

function formatVnd(amount: string | number): string {
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
}

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const productId = Number(params.id);
  const { addItem } = useCart();

  const [product, setProduct] = useState<ProductDto | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [addedMsg, setAddedMsg] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProduct = useCallback(async () => {
    if (!Number.isInteger(productId) || productId <= 0) {
      setError('Mã sản phẩm không hợp lệ.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await productService.getProductById(productId);
      setProduct(data);
      const activeVars = (data.variants ?? []).filter((v) => v.status === 'ACTIVE');
      const def = activeVars.find((v) => v.isDefault) ?? activeVars[0] ?? null;
      setSelectedVariantId(def ? def.id : null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Không thể tải chi tiết sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  const activeVariants = useMemo(
    () => (product?.variants ?? []).filter((v) => v.status === 'ACTIVE'),
    [product],
  );

  const selectedVariant: ProductVariantDto | null = useMemo(
    () => activeVariants.find((v) => v.id === selectedVariantId) ?? null,
    [activeVariants, selectedVariantId],
  );

  const activeSku = selectedVariant ? selectedVariant.sku : (product?.sku ?? '');
  const activePrice = selectedVariant
    ? Number(selectedVariant.price)
    : Number(product?.basePrice ?? 0);
  const activeComparePrice = selectedVariant
    ? selectedVariant.compareAtPrice
    : product?.compareAtPrice;

  const handleAddToCart = () => {
    if (!product || !activeSku || quantity < 1) return;
    addItem(
      {
        productId: product.id,
        variantId: selectedVariant ? selectedVariant.id : null,
        sku: activeSku,
        productName: product.name,
        variantName: selectedVariant ? selectedVariant.variantName : null,
        unitPrice: activePrice,
        imageUrl: product.images?.[0]?.imageUrl ?? null,
      },
      quantity,
    );
    setAddedMsg(`Đã thêm ${quantity} x ${product.name} (${activeSku}) vào giỏ hàng.`);
  };

  if (loading) {
    return (
      <PageContainer className="ch-page-pad">
        <Loading label="Đang tải chi tiết sản phẩm..." />
      </PageContainer>
    );
  }

  if (error || !product) {
    return (
      <PageContainer className="ch-page-pad">
        <ErrorState
          message={error ?? 'Không tìm thấy sản phẩm.'}
          onRetry={() => void loadProduct()}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title={product.name}
        subtitle={
          product.brand ? `Thương hiệu: ${product.brand} • SKU: ${activeSku}` : `SKU: ${activeSku}`
        }
        action={
          <Link href="/products" className="ch-btn ch-btn-secondary">
            Quay lại cửa hàng
          </Link>
        }
      />

      <div className="ch-detail-grid">
        <div className="ch-card">
          {product.images?.[0]?.imageUrl ? (
            <img src={product.images[0].imageUrl} alt={product.name} className="ch-detail-img" />
          ) : (
            <div className="ch-detail-img ch-img-placeholder">CleanHome Product</div>
          )}
          <p className="ch-detail-desc">
            {product.description || product.shortDescription || 'Sản phẩm vệ sinh chính hãng.'}
          </p>

          {product.attributes.length > 0 ? (
            <div>
              <h3 className="ch-sub-title">Thông số sản phẩm</h3>
              <ul className="ch-spec-list">
                {product.attributes.map((attr) => (
                  <li key={attr.id} className="ch-spec-item">
                    <span>{attr.attributeLabel}</span>
                    <strong>{attr.attributeValue}</strong>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="ch-detail-side">
          <div className="ch-card">
            <div className="ch-price-box">
              <span className="ch-price-large">{formatVnd(activePrice)}</span>
              {activeComparePrice && Number(activeComparePrice) > activePrice ? (
                <span className="ch-price-compare">{formatVnd(activeComparePrice)}</span>
              ) : null}
            </div>

            {activeVariants.length > 0 ? (
              <div className="ch-form-field">
                <span className="ch-form-label">Chọn phân loại / SKU</span>
                <div className="ch-chip-row">
                  {activeVariants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className={`ch-chip ${selectedVariantId === v.id ? 'ch-chip-active' : ''}`}
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setAddedMsg(null);
                      }}
                    >
                      {v.variantName} ({formatVnd(v.price)})
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {selectedVariant && selectedVariant.attributes.length > 0 ? (
              <ul className="ch-spec-list" style={{ marginBottom: 14 }}>
                {selectedVariant.attributes.map((attr) => (
                  <li key={attr.id} className="ch-spec-item">
                    <span>{attr.attributeLabel}</span>
                    <strong>{attr.attributeValue}</strong>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="ch-qty-row">
              <span className="ch-form-label">Số lượng</span>
              <div className="ch-qty-controls">
                <PrimaryButton
                  type="button"
                  variant="secondary"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Giảm số lượng"
                >
                  -
                </PrimaryButton>
                <span className="ch-qty-value">{quantity}</span>
                <PrimaryButton
                  type="button"
                  variant="secondary"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Tăng số lượng"
                >
                  +
                </PrimaryButton>
              </div>
            </div>

            {addedMsg ? (
              <div className="ch-alert ch-alert-success" role="status">
                {addedMsg}{' '}
                <Link href="/cart" className="ch-text-link">
                  Xem giỏ hàng
                </Link>
              </div>
            ) : null}

            <PrimaryButton
              type="button"
              fullWidth
              disabled={!activeSku || quantity < 1}
              onClick={handleAddToCart}
            >
              Thêm vào giỏ hàng
            </PrimaryButton>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
