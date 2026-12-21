'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { ServiceOrderDto, ServiceOrderStatus } from '@cleanhome/contracts';
import { ProtectedRoute } from '@/components/auth/protected-route';
import {
  EmptyState,
  ErrorState,
  FormSelect,
  Loading,
  Modal,
  PageContainer,
  Pagination,
  PrimaryButton,
  SectionHeading,
} from '@/components/ui';
import { ApiClientError } from '@/lib/api-error';
import { orderService } from '@/services/order.service';

const STATUS_FILTERS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'PENDING', label: 'Chờ xác nhận (PENDING)' },
  { value: 'CONFIRMED', label: 'Đã xác nhận (CONFIRMED)' },
  { value: 'ASSIGNED', label: 'Đã phân công (ASSIGNED)' },
  { value: 'IN_PROGRESS', label: 'Đang thực hiện (IN_PROGRESS)' },
  { value: 'COMPLETED', label: 'Hoàn thành (COMPLETED)' },
  { value: 'CANCELLED', label: 'Đã hủy (CANCELLED)' },
] as const;

function formatVnd(amount: string | number): string {
  return `${Number(amount).toLocaleString('vi-VN')} đ`;
}

function ServiceOrdersContent() {
  const [orders, setOrders] = useState<ServiceOrderDto[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [detailOrder, setDetailOrder] = useState<ServiceOrderDto | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await orderService.listMyServiceOrders({
        page,
        limit: 10,
        status: statusFilter ? (statusFilter as ServiceOrderStatus) : undefined,
      });
      setOrders(res.items);
      setTotalPages(Math.max(1, res.meta.totalPages));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Không thể tải đơn dịch vụ.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleOpenDetail = async (id: number) => {
    setActionError(null);
    try {
      const detail = await orderService.getMyServiceOrder(id);
      setDetailOrder(detail);
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Không thể tải chi tiết đơn.');
    }
  };

  const handleCancelOrder = async (id: number) => {
    setActionError(null);
    try {
      await orderService.cancelMyServiceOrder(id, 'Khách hàng hủy đơn trên cổng dịch vụ');
      setDetailOrder(null);
      await loadOrders();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Không thể hủy đơn.');
    }
  };

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title="Đơn dịch vụ vệ sinh"
        subtitle="Theo dõi tiến độ thực hiện và lịch sử đặt dịch vụ của bạn."
        action={
          <div className="ch-btn-group">
            <Link href="/orders/products" className="ch-btn ch-btn-secondary">
              Xem đơn sản phẩm
            </Link>
            <Link href="/booking" className="ch-btn ch-btn-primary">
              + Đặt dịch vụ mới
            </Link>
          </div>
        }
      />

      <div className="ch-filter-bar">
        <FormSelect
          label="Lọc theo trạng thái"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={STATUS_FILTERS}
        />
      </div>

      {actionError ? (
        <div className="ch-alert ch-alert-error" role="alert">
          {actionError}
        </div>
      ) : null}

      {loading ? (
        <Loading label="Đang tải danh sách đơn dịch vụ..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadOrders()} />
      ) : orders.length === 0 ? (
        <EmptyState
          title="Chưa có đơn dịch vụ nào"
          description="Đặt lịch dịch vụ vệ sinh ngay để trải nghiệm."
          action={
            <Link href="/booking" className="ch-btn ch-btn-primary">
              Đặt lịch ngay
            </Link>
          }
        />
      ) : (
        <>
          <div className="ch-order-list">
            {orders.map((ord) => {
              const canCancel = ord.orderStatus === 'PENDING' || ord.orderStatus === 'CONFIRMED';
              return (
                <article key={ord.id} className="ch-card ch-order-card">
                  <div className="ch-order-top">
                    <div>
                      <strong>{ord.orderCode}</strong>
                      <p className="ch-muted">
                        Lịch hẹn: {new Date(ord.scheduledStartAt).toLocaleString('vi-VN')} (
                        {ord.estimatedDurationMinutes} phút)
                      </p>
                    </div>
                    <span className="ch-badge ch-badge-blue">{ord.orderStatus}</span>
                  </div>

                  <p className="ch-address-line">
                    Địa chỉ: {ord.address?.fullAddress ?? 'Đang cập nhật'}
                  </p>
                  <p className="ch-price-tag">Tổng tiền: {formatVnd(ord.totalAmount)}</p>

                  <div className="ch-address-actions">
                    <PrimaryButton
                      type="button"
                      variant="secondary"
                      onClick={() => void handleOpenDetail(ord.id)}
                    >
                      Chi tiết
                    </PrimaryButton>
                    {canCancel ? (
                      <PrimaryButton
                        type="button"
                        variant="danger"
                        onClick={() => void handleCancelOrder(ord.id)}
                      >
                        Hủy đơn
                      </PrimaryButton>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}

      <Modal
        open={Boolean(detailOrder)}
        title={detailOrder ? `Chi tiết đơn ${detailOrder.orderCode}` : 'Chi tiết đơn'}
        onClose={() => setDetailOrder(null)}
      >
        {detailOrder ? (
          <div className="ch-summary-list">
            <p>
              <strong>Trạng thái:</strong> {detailOrder.orderStatus} (Thanh toán:{' '}
              {detailOrder.paymentStatus})
            </p>
            <p>
              <strong>Địa chỉ:</strong> {detailOrder.address?.fullAddress}
            </p>
            <p>
              <strong>Hạng mục:</strong>
            </p>
            <ul className="ch-spec-list">
              {detailOrder.items.map((item) => (
                <li key={item.id} className="ch-spec-item">
                  <span>
                    {item.serviceNameSnapshot}
                    {item.optionNameSnapshot ? ` (${item.optionNameSnapshot})` : ''}
                  </span>
                  <span>{formatVnd(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <p>
              <strong>Tổng cộng:</strong> {formatVnd(detailOrder.totalAmount)}
            </p>
            {detailOrder.statusHistory && detailOrder.statusHistory.length > 0 ? (
              <div>
                <strong>Lịch sử trạng thái:</strong>
                <ul className="ch-spec-list">
                  {detailOrder.statusHistory.map((h) => (
                    <li key={h.id} className="ch-muted">
                      {h.toStatus} — {new Date(h.createdAt).toLocaleString('vi-VN')}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </PageContainer>
  );
}

export default function ServiceOrdersPage() {
  return (
    <ProtectedRoute>
      <ServiceOrdersContent />
    </ProtectedRoute>
  );
}
