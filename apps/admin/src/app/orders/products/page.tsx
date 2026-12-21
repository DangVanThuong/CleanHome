'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ProductOrderDto } from '@cleanhome/contracts';
import {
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
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

  async function handleStatusUpdate(orderId: number, status: string) {
    setError(null);
    setMessage(null);
    try {
      await adminService.updateProductOrderStatus(orderId, status);
      setMessage(`Đã cập nhật trạng thái đơn #${orderId} sang ${translateStatusLabel(status)}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đơn.');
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
            Xác nhận đơn mua sản phẩm và theo dõi trạng thái thanh toán.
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
                    {order.orderStatus === 'PENDING' ? (
                      <button
                        type="button"
                        className="ch-btn ch-btn-primary"
                        onClick={() => void handleStatusUpdate(order.id, 'CONFIRMED')}
                      >
                        Xác nhận đơn
                      </button>
                    ) : (
                      <span className="ch-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
