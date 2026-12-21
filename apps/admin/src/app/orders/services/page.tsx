'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ServiceOrderDto, StaffProfileDto } from '@cleanhome/contracts';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminServiceOrdersPage() {
  const [orders, setOrders] = useState<ServiceOrderDto[]>([]);
  const [staffList, setStaffList] = useState<StaffProfileDto[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordersRes, staffRes] = await Promise.all([
        adminService.listServiceOrders(1, 30),
        adminService.listStaff(1, 50),
      ]);
      setOrders(ordersRes.items);
      setStaffList(staffRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách đơn dịch vụ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleConfirm(orderId: number) {
    setError(null);
    setMessage(null);
    try {
      await adminService.updateServiceOrderStatus(orderId, 'CONFIRMED');
      setMessage(`Đã xác nhận đơn dịch vụ #${orderId}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác nhận đơn dịch vụ.');
    }
  }

  async function handleAssign(orderId: number) {
    const staffId = selectedStaff[orderId];
    if (!staffId) return;
    setError(null);
    setMessage(null);
    try {
      await adminService.assignStaffToOrder({ serviceOrderId: orderId, staffId });
      setMessage(`Đã phân công nhân viên #${staffId} cho đơn #${orderId}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể phân công nhân viên.');
    }
  }

  return (
    <AdminShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Quản lý Đơn dịch vụ (SERVICE_ORDER)</h1>
      {error && <div className="ch-alert-error">{error}</div>}
      {message && <div className="ch-alert-success">{message}</div>}

      {loading ? (
        <div className="ch-admin-loading">Đang tải đơn dịch vụ...</div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Thời gian</th>
                <th>Tổng tiền</th>
                <th>Trạng thái</th>
                <th>Phân công nhân viên</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <strong>{order.orderCode}</strong>
                  </td>
                  <td>{new Date(order.scheduledStartAt).toLocaleString('vi-VN')}</td>
                  <td>{Number(order.totalAmount).toLocaleString('vi-VN')} đ</td>
                  <td>
                    <span className="ch-badge">{order.orderStatus}</span>
                  </td>
                  <td>
                    {order.orderStatus === 'PENDING' ? (
                      <button
                        type="button"
                        className="ch-btn ch-btn-primary"
                        onClick={() => void handleConfirm(order.id)}
                      >
                        Xác nhận đơn
                      </button>
                    ) : order.orderStatus === 'CONFIRMED' || order.orderStatus === 'ASSIGNED' ? (
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <select
                          className="ch-select"
                          style={{ maxWidth: '180px' }}
                          value={selectedStaff[order.id] ?? ''}
                          onChange={(e) =>
                            setSelectedStaff((prev) => ({
                              ...prev,
                              [order.id]: Number(e.target.value),
                            }))
                          }
                        >
                          <option value="">Chọn nhân viên</option>
                          {staffList.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.fullName} ({s.staffCode})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="ch-btn ch-btn-primary"
                          disabled={!selectedStaff[order.id]}
                          onClick={() => void handleAssign(order.id)}
                        >
                          Phân công
                        </button>
                      </div>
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
