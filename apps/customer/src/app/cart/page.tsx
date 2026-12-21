'use client';

import Link from 'next/link';
import { EmptyState, PageContainer, PrimaryButton, SectionHeading } from '@/components/ui';
import { useCart } from '@/hooks/use-cart';

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

export default function CartPage() {
  const { items, totalItems, estimatedSubtotal, updateQuantity, removeItem, clearCart } = useCart();

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title="Giỏ hàng sản phẩm"
        subtitle={`Bạn đang có ${totalItems} sản phẩm trong giỏ hàng.`}
        action={
          <div className="ch-btn-group">
            <Link href="/products" className="ch-btn ch-btn-secondary">
              Tiếp tục mua sắm
            </Link>
            {items.length > 0 ? (
              <PrimaryButton type="button" variant="danger" onClick={clearCart}>
                Xóa toàn bộ giỏ
              </PrimaryButton>
            ) : null}
          </div>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title="Giỏ hàng của bạn đang trống"
          description="Khám phá các sản phẩm vệ sinh chính hãng tại cửa hàng CleanHome."
          action={
            <Link href="/products" className="ch-btn ch-btn-primary">
              Khám phá sản phẩm
            </Link>
          }
        />
      ) : (
        <div className="ch-detail-grid">
          <div className="ch-order-list">
            {items.map((item) => (
              <article key={item.sku} className="ch-card ch-cart-item">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.productName} className="ch-cart-thumb" />
                ) : (
                  <div className="ch-cart-thumb ch-img-placeholder">CH</div>
                )}

                <div className="ch-cart-info">
                  <Link href={`/products/${item.productId}`} className="ch-catalog-title">
                    {item.productName}
                  </Link>
                  <p className="ch-muted">
                    SKU: {item.sku}
                    {item.variantName ? ` • ${item.variantName}` : ''}
                  </p>
                  <p className="ch-price-tag">{formatVnd(item.unitPrice)}</p>
                </div>

                <div className="ch-cart-controls">
                  <div className="ch-qty-controls">
                    <PrimaryButton
                      type="button"
                      variant="secondary"
                      disabled={item.quantity <= 1}
                      onClick={() => updateQuantity(item.sku, Math.max(1, item.quantity - 1))}
                      aria-label="Giảm số lượng"
                    >
                      -
                    </PrimaryButton>
                    <span className="ch-qty-value">{item.quantity}</span>
                    <PrimaryButton
                      type="button"
                      variant="secondary"
                      onClick={() => updateQuantity(item.sku, item.quantity + 1)}
                      aria-label="Tăng số lượng"
                    >
                      +
                    </PrimaryButton>
                  </div>
                  <strong className="ch-price-tag">
                    {formatVnd(item.unitPrice * item.quantity)}
                  </strong>
                  <PrimaryButton
                    type="button"
                    variant="danger"
                    onClick={() => removeItem(item.sku)}
                  >
                    Xóa
                  </PrimaryButton>
                </div>
              </article>
            ))}
          </div>

          <aside className="ch-card ch-cart-summary">
            <h3 className="ch-sub-title">Tóm tắt giỏ hàng</h3>
            <div className="ch-spec-item">
              <span>Tổng số lượng</span>
              <strong>{totalItems} sản phẩm</strong>
            </div>
            <div className="ch-spec-item" style={{ marginTop: 10 }}>
              <span>Tạm tính</span>
              <strong className="ch-price-large">{formatVnd(estimatedSubtotal)}</strong>
            </div>
            <p className="ch-muted" style={{ marginTop: 12 }}>
              * Giá cuối cùng sẽ được Backend xác minh khi đặt hàng ở bước tiếp theo.
            </p>
            <div style={{ marginTop: 16 }}>
              <Link
                href="/checkout"
                className="ch-btn ch-btn-primary"
                style={{ width: '100%', textAlign: 'center', display: 'block' }}
              >
                Tiến hành thanh toán
              </Link>
            </div>
          </aside>
        </div>
      )}
    </PageContainer>
  );
}
