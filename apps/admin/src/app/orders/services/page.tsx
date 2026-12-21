'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ServiceOrderDto, StaffProfileDto } from '@cleanhome/contracts';
import { StatusBadge, UiLoader, UiSearchInput } from '@cleanhome/ui';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

const FILTER_TABS = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ xử lý' },
  { value: 'CONFIRMED', label: 'Đã xác nhận' },
  { value: 'ASSIGNED', label: 'Đã phân công' },
  { value: 'IN_PROGRESS', label: 'Đang thực hiện' },
  { value: 'COMPLETED', label: 'Hoàn thành' },
] as const;

export default function AdminServiceOrdersPage() {
  const [orders, setOrders] = useState<ServiceOrderDto[]>([]);
  const [staffList, setStaffList] = useState<StaffProfileDto[]>([]);
  const [selectedStaff, setSelectedStaff] = useState<Record<number, number>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordersRes, staffRes] = await Promise.all([
        adminService.listServiceOrders(1, 50),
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
          <h1 style={{ margin: '0 0 4px', fontSize: '20px' }}>Quản lý đơn dịch vụ</h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Xác nhận lịch hẹn và phân công nhân viên vệ sinh phù hợp.
          </p>
        </div>
        <div style={{ minWidth: '240px' }}>
          <UiSearchInput
            value={search}
            onChange={setSearch}
            onClear={() => setSearch('')}
            placeholder="Tìm theo mã đơn..."
            aria-label="Tìm theo mã đơn dịch vụ"
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {FILTER_TABS.map((tab) => (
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
          <UiLoader label="Đang tải đơn dịch vụ..." />
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có đơn dịch vụ phù hợp.
          </p>
        </div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Thời gian</th>
                <th>Tổng tiền</th>
                <th>Trạng thái</th>
                <th>Điều phối</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <strong className="ch-mono">{order.orderCode}</strong>
                  </td>
                  <td>{new Date(order.scheduledStartAt).toLocaleString('vi-VN')}</td>
                  <td className="ch-num">{Number(order.totalAmount).toLocaleString('vi-VN')} đ</td>
                  <td>
                    <StatusBadge status={order.orderStatus} />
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
                          aria-label={`Chọn nhân viên cho đơn ${order.orderCode}`}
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
