'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { StaffProfileDto, StaffWorkStatus } from '@cleanhome/contracts';
import {
  ChConfirmDialog,
  ChSideDrawer,
  StatusBadge,
  translateStatusLabel,
  UiLoader,
  UiSearchInput,
} from '@cleanhome/ui';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffProfileDto[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [detailMember, setDetailMember] = useState<StaffProfileDto | null>(null);
  const [pendingStatus, setPendingStatus] = useState<{
    member: StaffProfileDto;
    workStatus: StaffWorkStatus;
  } | null>(null);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.listStaff(1, 50);
      setStaff(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách nhân viên.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  async function confirmStatusChange() {
    if (!pendingStatus || submitting) return;
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await adminService.updateStaffStatus(pendingStatus.member.id, pendingStatus.workStatus);
      setMessage(
        `Đã cập nhật trạng thái nhân viên ${pendingStatus.member.fullName} sang ${translateStatusLabel(pendingStatus.workStatus)}.`,
      );
      setPendingStatus(null);
      await loadStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái nhân viên.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      if (statusFilter && s.workStatus !== statusFilter) return false;
      if (
        q &&
        !s.fullName.toLowerCase().includes(q) &&
        !s.staffCode.toLowerCase().includes(q) &&
        !(s.email ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [staff, search, statusFilter]);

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
          <h1 style={{ margin: '0 0 4px', fontSize: '20px' }}>Quản lý Nhân viên</h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Theo dõi hồ sơ nhân viên, khu vực phụ trách và điều chỉnh trạng thái làm việc.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="ch-select"
            aria-label="Lọc trạng thái nhân viên"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: '160px' }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="ON_LEAVE">Nghỉ phép</option>
            <option value="SUSPENDED">Tạm đình chỉ</option>
            <option value="INACTIVE">Ngừng hoạt động</option>
          </select>
          <div style={{ minWidth: '220px' }}>
            <UiSearchInput
              value={search}
              onChange={setSearch}
              onClear={() => setSearch('')}
              placeholder="Tìm tên, mã NV, email..."
              aria-label="Tìm nhân viên"
            />
          </div>
        </div>
      </div>

      {error && <div className="ch-alert-error">{error}</div>}
      {message && <div className="ch-alert-success">{message}</div>}

      {loading ? (
        <div className="ch-admin-loading">
          <UiLoader label="Đang tải danh sách nhân viên..." />
        </div>
      ) : filteredStaff.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có hồ sơ nhân viên phù hợp.
          </p>
        </div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã NV</th>
                <th>Họ tên</th>
                <th>Liên hệ</th>
                <th>Khu vực &amp; Kỹ năng</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredStaff.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong className="ch-mono">{s.staffCode}</strong>
                  </td>
                  <td>{s.fullName}</td>
                  <td>
                    <div>{s.email}</div>
                    <div className="ch-muted">{s.phone}</div>
                  </td>
                  <td>
                    <div>{s.serviceZone ?? '—'}</div>
                    <div className="ch-muted">
                      {s.skills && s.skills.length > 0
                        ? s.skills.map((sk) => sk.name).join(', ')
                        : 'Chưa gán kỹ năng'}
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={s.workStatus} />
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="ch-btn ch-btn-secondary"
                        onClick={() => setDetailMember(s)}
                      >
                        Chi tiết
                      </button>
                      <select
                        className="ch-select"
                        aria-label={`Đổi trạng thái ${s.fullName}`}
                        style={{ maxWidth: '150px' }}
                        value={s.workStatus}
                        onChange={(e) => {
                          const next = e.target.value as StaffWorkStatus;
                          if (next !== s.workStatus) {
                            setPendingStatus({ member: s, workStatus: next });
                          }
                        }}
                      >
                        <option value="ACTIVE">Hoạt động</option>
                        <option value="ON_LEAVE">Nghỉ phép</option>
                        <option value="SUSPENDED">Tạm đình chỉ</option>
                        <option value="INACTIVE">Ngừng hoạt động</option>
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ChConfirmDialog
        open={pendingStatus !== null}
        onClose={() => setPendingStatus(null)}
        onConfirm={confirmStatusChange}
        loading={submitting}
        danger={pendingStatus?.workStatus === 'SUSPENDED' || pendingStatus?.workStatus === 'INACTIVE'}
        badge="Thay đổi trạng thái nhân viên"
        title={`Cập nhật ${pendingStatus?.member.fullName ?? ''} sang ${translateStatusLabel(pendingStatus?.workStatus ?? '')}?`}
        description="Thay đổi trạng thái làm việc ảnh hưởng trực tiếp đến khả năng nhận phân công ca dịch vụ mới."
        confirmLabel="Xác nhận thay đổi"
      />

      <ChSideDrawer
        open={detailMember !== null}
        onClose={() => setDetailMember(null)}
        badge="Hồ sơ nhân viên"
        title={detailMember?.fullName ?? ''}
        subtitle={detailMember?.staffCode}
      >
        {detailMember ? (
          <div style={{ display: 'grid', gap: '12px', fontSize: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="ch-muted">Trạng thái làm việc</span>
              <StatusBadge status={detailMember.workStatus} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="ch-muted">Email</span>
              <strong>{detailMember.email ?? '—'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="ch-muted">Số điện thoại</span>
              <strong>{detailMember.phone ?? '—'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span className="ch-muted">Khu vực hoạt động</span>
              <strong>{detailMember.serviceZone ?? '—'}</strong>
            </div>
          </div>
        ) : null}
      </ChSideDrawer>
    </AdminShell>
  );
}
