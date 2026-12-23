'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ProductOrderDto } from '@cleanhome/contracts';
import {
  ChConfirmDialog,
  ChSideDrawer,
  StatusBadge,
  translatePaymentMethod,
  translateStatusLabel,
  UiLoader,
  UiSearchInput,
} from '@cleanhome/ui';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

const ORDER_FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ xử lý' },
  { value: 'CONFIRMED', label: 'Đã xác nhận' },
  { value: 'PROCESSING', label: 'Đang xử lý' },
  { value: 'SHIPPED', label: 'Đang giao' },
  { value: 'DELIVERED', label: 'Đã giao' },
] as const;

export default function AdminProductOrdersPage() {
  const [orders, setOrders] = useState<ProductOrderDto[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [detailOrder, setDetailOrder] = useState<ProductOrderDto | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    order: ProductOrderDto;
    nextStatus: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.listProductOrders(1, 50);
      setOrders(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải đơn sản phẩm.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function executeStatusUpdate() {
    if (!pendingAction || submitting) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await adminService.updateProductOrderStatus(
        pendingAction.order.id,
        pendingAction.nextStatus,
      );
      setMessage(
        `Đã cập nhật trạng thái đơn ${pendingAction.order.orderCode} sang ${translateStatusLabel(pendingAction.nextStatus)}.`,
      );
      setPendingAction(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đơn.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter && o.orderStatus !== statusFilter) return false;
      if (q && !o.orderCode.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, search, statusFilter]);

  return (
    <AdminShell>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: '20px' }}>Quản lý đơn sản phẩm</h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Xác nhận đơn mua sản phẩm, kiểm tra chi tiết và theo dõi trạng thái thanh toán.
          </p>
        </div>
        <div style={{ minWidth: '240px' }}>
          <UiSearchInput
            value={search}
            onChange={setSearch}
            onClear={() => setSearch('')}
            placeholder="Tìm theo mã đơn..."
            aria-label="Tìm theo mã đơn sản phẩm"
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {ORDER_FILTERS.map((tab) => (
          <button
            key={tab.label}
            type="button"
            className={`ch-btn ${statusFilter === tab.value ? 'ch-btn-primary' : 'ch-btn-secondary'}`}
            onClick={() => setStatusFilter(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <div className="ch-alert-error">{error}</div>}
      {message && <div className="ch-alert-success">{message}</div>}

      {loading ? (
        <div className="ch-admin-loading">
          <UiLoader label="Đang tải đơn sản phẩm..." />
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có đơn sản phẩm phù hợp.
          </p>
        </div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Tổng tiền</th>
                <th>Phương thức</th>
                <th>Trạng thái đơn</th>
                <th>Thanh toán</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <strong className="ch-mono">{order.orderCode}</strong>
                  </td>
                  <td className="ch-num">{Number(order.totalAmount).toLocaleString('vi-VN')} đ</td>
                  <td>{translatePaymentMethod(order.paymentMethod ?? '')}</td>
                  <td>
                    <StatusBadge status={order.orderStatus} />
                  </td>
                  <td>
                    <StatusBadge status={order.paymentStatus} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="ch-btn ch-btn-secondary"
                        onClick={() => setDetailOrder(order)}
                      >
                        Chi tiết
                      </button>
                      {order.orderStatus === 'PENDING' ? (
                        <button
                          type="button"
                          className="ch-btn ch-btn-primary"
                          onClick={() => setPendingAction({ order, nextStatus: 'CONFIRMED' })}
                        >
                          Xác nhận đơn
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ChConfirmDialog
        open={pendingAction !== null}
        onClose={() => setPendingAction(null)}
        onConfirm={executeStatusUpdate}
        loading={submitting}
        badge="Cập nhật đơn sản phẩm"
        title={`Chuyển đơn ${pendingAction?.order.orderCode ?? ''} sang ${translateStatusLabel(pendingAction?.nextStatus ?? '')}?`}
        description="Hệ thống sẽ cập nhật trạng thái đơn sản phẩm trực tiếp qua Order Service theo đúng state machine hiện có."
        confirmLabel="Xác nhận cập nhật"
      />

      <ChSideDrawer
        open={detailOrder !== null}
        onClose={() => setDetailOrder(null)}
        badge="Chi tiết đơn sản phẩm"
        title={detailOrder?.orderCode ?? ''}
        subtitle={
          detailOrder
            ? `Ngày đặt: ${new Date(detailOrder.createdAt).toLocaleString('vi-VN')}`
            : undefined
        }
      >
        {detailOrder ? (
          <div style={{ display: 'grid', gap: '12px', fontSize: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="ch-muted">Trạng thái đơn</span>
              <StatusBadge status={detailOrder.orderStatus} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="ch-muted">Thanh toán</span>
              <StatusBadge status={detailOrder.paymentStatus} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="ch-muted">Phương thức</span>
              <strong>{translatePaymentMethod(detailOrder.paymentMethod ?? '')}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="ch-muted">Tổng thanh toán</span>
              <strong className="ch-num">
                {Number(detailOrder.totalAmount).toLocaleString('vi-VN')} đ
              </strong>
            </div>
            {detailOrder.items && detailOrder.items.length > 0 ? (
              <div
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--ch-ivory)',
                  border: '1px solid var(--ch-line)',
                }}
              >
                <div className="ch-muted" style={{ fontSize: '12px', marginBottom: '8px' }}>
                  Danh sách sản phẩm ({detailOrder.items.length})
                </div>
                {detailOrder.items.map((it) => (
                  <div
                    key={it.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '6px 0',
                      borderBottom: '1px dashed var(--ch-line)',
                    }}
                  >
                    <span>
                      {it.productNameSnapshot} ({it.skuSnapshot}) × {it.quantity}
                    </span>
                    <strong className="ch-num">
                      {Number(it.lineTotal).toLocaleString('vi-VN')} đ
                    </strong>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </ChSideDrawer>
    </AdminShell>
  );
}
