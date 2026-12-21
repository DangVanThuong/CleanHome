'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ProductOrderDto } from '@cleanhome/contracts';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminProductOrdersPage() {
  const [orders, setOrders] = useState<ProductOrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.listProductOrders(1, 30);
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
      setMessage(`Đã cập nhật trạng thái đơn #${orderId} sang ${status}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đơn.');
    }
  }

  return (
    <AdminShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Quản lý Đơn sản phẩm (PRODUCT_ORDER)</h1>
      {error && <div className="ch-alert-error">{error}</div>}
      {message && <div className="ch-alert-success">{message}</div>}

      {loading ? (
        <div className="ch-admin-loading">Đang tải đơn sản phẩm...</div>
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
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <strong>{order.orderCode}</strong>
                  </td>
                  <td>{Number(order.totalAmount).toLocaleString('vi-VN')} đ</td>
                  <td>{order.paymentMethod}</td>
                  <td>
                    <span className="ch-badge">{order.orderStatus}</span>
                  </td>
                  <td>{order.paymentStatus}</td>
                  <td>
                    {order.orderStatus === 'PENDING' && (
                      <button
                        type="button"
                        className="ch-btn ch-btn-primary"
                        onClick={() => void handleStatusUpdate(order.id, 'CONFIRMED')}
                      >
                        Xác nhận đơn
                      </button>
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
