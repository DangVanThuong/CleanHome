'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { ProductOrderDto, ProductOrderStatus } from '@cleanhome/contracts';
import { ProtectedRoute } from '@/components/auth/protected-route';
import {
  EmptyState,
  ErrorState,
  Loading,
  PageContainer,
  Pagination,
  SectionHeading,
} from '@/components/ui';
import { orderService } from '@/services/order.service';

const STATUS_OPTIONS: Array<{ value: '' | ProductOrderStatus; label: string }> = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'PENDING', label: 'Chờ xác nhận' },
  { value: 'CONFIRMED', label: 'Đã xác nhận' },
  { value: 'PROCESSING', label: 'Đang xử lý' },
  { value: 'SHIPPED', label: 'Đang giao hàng' },
  { value: 'DELIVERED', label: 'Đã giao hàng' },
  { value: 'CANCELLED', label: 'Đã hủy' },
];

function formatVnd(amount: number | string): string {
  const num = typeof amount === 'string' ? Number(amount) : amount;
  return `${(Number.isFinite(num) ? num : 0).toLocaleString('vi-VN')} đ`;
}

function ProductOrdersContent() {
  const [items, setItems] = useState<ProductOrderDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | ProductOrderStatus>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await orderService.listMyProductOrders({
        page,
        limit: 10,
        status: statusFilter || undefined,
      });
      setItems(res.items);
      setTotalPages(res.meta.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách đơn sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title="Đơn hàng sản phẩm"
        subtitle="Theo dõi trạng thái và chi tiết các đơn mua sản phẩm vệ sinh."
        action={
          <div className="ch-btn-group">
            <Link href="/orders/services" className="ch-btn ch-btn-secondary">
              Đơn dịch vụ
            </Link>
            <Link href="/products" className="ch-btn ch-btn-primary">
              Mua sắm thêm
            </Link>
          </div>
        }
      />

      <div style={{ marginBottom: '16px', maxWidth: '260px' }}>
        <select
          className="ch-input"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as '' | ProductOrderStatus);
            setPage(1);
          }}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.label} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <Loading label="Đang tải đơn hàng sản phẩm..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadOrders()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Chưa có đơn hàng sản phẩm"
          description="Bạn chưa có đơn mua sản phẩm nào phù hợp với bộ lọc."
          action={
            <Link href="/products" className="ch-btn ch-btn-primary">
              Khám phá sản phẩm
            </Link>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {items.map((order) => (
            <article key={order.id} className="ch-card">
              <div className="ch-card-header-row">
                <div>
                  <strong>{order.orderCode}</strong>
                  <div className="ch-muted-note">
                    Ngày đặt: {new Date(order.createdAt).toLocaleString('vi-VN')}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className="ch-badge">{order.orderStatus}</span>{' '}
                  <span className="ch-badge">{order.paymentStatus}</span>
                </div>
              </div>

              <div className="ch-summary-row" style={{ marginTop: '10px' }}>
                <span>
                  {order.items.length} sản phẩm ({order.paymentMethod})
                </span>
                <strong>{formatVnd(order.totalAmount)}</strong>
              </div>

              <div style={{ marginTop: '12px' }}>
                <Link href={`/orders/products/${order.id}`} className="ch-link">
                  Xem chi tiết đơn hàng
                </Link>
              </div>
            </article>
          ))}

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}
    </PageContainer>
  );
}

export default function ProductOrdersPage() {
  return (
    <ProtectedRoute>
      <ProductOrdersContent />
    </ProtectedRoute>
  );
}
