'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { ServiceOrderDto, StaffProfileDto } from '@cleanhome/contracts';
import {
  ChConfirmDialog,
  ChModal,
  ChSideDrawer,
  StatusBadge,
  UiLoader,
  UiSearchInput,
} from '@cleanhome/ui';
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
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [detailOrder, setDetailOrder] = useState<ServiceOrderDto | null>(null);
  const [confirmOrder, setConfirmOrder] = useState<ServiceOrderDto | null>(null);
  const [assignOrder, setAssignOrder] = useState<ServiceOrderDto | null>(null);
  const [assignStaffId, setAssignStaffId] = useState<string>('');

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

  async function handleConfirmOrder() {
    if (!confirmOrder || submitting) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await adminService.updateServiceOrderStatus(confirmOrder.id, 'CONFIRMED');
      setMessage(`Đã xác nhận đơn dịch vụ ${confirmOrder.orderCode}.`);
      setConfirmOrder(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác nhận đơn dịch vụ.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAssignSubmit(e: FormEvent) {
    e.preventDefault();
    if (!assignOrder || !assignStaffId || submitting) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await adminService.assignStaffToOrder({
        serviceOrderId: assignOrder.id,
        staffId: Number(assignStaffId),
      });
      setMessage(`Đã phân công nhân viên #${assignStaffId} cho đơn ${assignOrder.orderCode}.`);
      setAssignOrder(null);
      setAssignStaffId('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể phân công nhân viên.');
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
          <h1 style={{ margin: '0 0 4px', fontSize: '20px' }}>Quản lý đơn dịch vụ</h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Xác nhận lịch hẹn và mở biểu mẫu phân công nhân viên vệ sinh phù hợp.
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
                <th>Thao tác</th>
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
                          onClick={() => setConfirmOrder(order)}
                        >
                          Xác nhận đơn
                        </button>
                      ) : order.orderStatus === 'CONFIRMED' || order.orderStatus === 'ASSIGNED' ? (
                        <button
                          type="button"
                          className="ch-btn ch-btn-primary"
                          onClick={() => {
                            setAssignOrder(order);
                            setAssignStaffId('');
                          }}
                        >
                          Phân công nhân viên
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
        open={confirmOrder !== null}
        onClose={() => setConfirmOrder(null)}
        onConfirm={handleConfirmOrder}
        loading={submitting}
        badge="Xác nhận đơn dịch vụ"
        title={`Xác nhận đơn ${confirmOrder?.orderCode ?? ''}?`}
        description="Sau khi xác nhận (CONFIRMED), bạn có thể tiến hành phân công nhân viên vệ sinh cho ca làm này."
        confirmLabel="Xác nhận đơn"
      />

      <ChModal
        open={assignOrder !== null}
        onClose={() => setAssignOrder(null)}
        badge="Điều phối nhân viên"
        title={`Phân công nhân viên — ${assignOrder?.orderCode ?? ''}`}
        subtitle={
          assignOrder
            ? `Lịch hẹn: ${new Date(assignOrder.scheduledStartAt).toLocaleString('vi-VN')}`
            : undefined
        }
        size="md"
      >
        <form onSubmit={(e) => void handleAssignSubmit(e)} style={{ display: 'grid', gap: '14px' }}>
          <div>
            <label
              htmlFor="admin-assign-staff-select"
              style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}
            >
              Chọn nhân viên phụ trách *
            </label>
            <select
              id="admin-assign-staff-select"
              className="ch-select"
              value={assignStaffId}
              onChange={(e) => setAssignStaffId(e.target.value)}
              required
            >
              <option value="">-- Chọn nhân viên --</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.staffCode}) — {s.workStatus}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button
              type="button"
              className="ch-btn ch-btn-secondary"
              onClick={() => setAssignOrder(null)}
              disabled={submitting}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="ch-btn ch-btn-primary"
              disabled={!assignStaffId || submitting}
            >
              {submitting ? 'Đang phân công...' : 'Xác nhận phân công'}
            </button>
          </div>
        </form>
      </ChModal>

      <ChSideDrawer
        open={detailOrder !== null}
        onClose={() => setDetailOrder(null)}
        badge="Chi tiết đơn dịch vụ"
        title={detailOrder?.orderCode ?? ''}
        subtitle={
          detailOrder
            ? `Khởi tạo: ${new Date(detailOrder.createdAt).toLocaleString('vi-VN')}`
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
              <span className="ch-muted">Tổng chi phí</span>
              <strong className="ch-num">
                {Number(detailOrder.totalAmount).toLocaleString('vi-VN')} đ
              </strong>
            </div>
            <div
              style={{
                padding: '12px',
                borderRadius: '10px',
                background: 'var(--ch-ivory)',
                border: '1px solid var(--ch-line)',
              }}
            >
              <div className="ch-muted" style={{ fontSize: '12px', marginBottom: '4px' }}>
                Thời gian thực hiện
              </div>
              <strong>
                {new Date(detailOrder.scheduledStartAt).toLocaleString('vi-VN')} →{' '}
                {new Date(detailOrder.scheduledEndAt).toLocaleString('vi-VN')}
              </strong>
            </div>
            {detailOrder.customerNote ? (
              <div
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--ch-ivory)',
                  border: '1px solid var(--ch-line)',
                }}
              >
                <div className="ch-muted" style={{ fontSize: '12px', marginBottom: '4px' }}>
                  Ghi chú khách hàng
                </div>
                <div>{detailOrder.customerNote}</div>
              </div>
            ) : null}
          </div>
        ) : null}
      </ChSideDrawer>
    </AdminShell>
  );
}
