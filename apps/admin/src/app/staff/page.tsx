'use client';

import { useCallback, useEffect, useState } from 'react';
import type { StaffProfileDto, StaffWorkStatus } from '@cleanhome/contracts';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffProfileDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

  async function handleStatusChange(member: StaffProfileDto, workStatus: StaffWorkStatus) {
    setError(null);
    setMessage(null);
    try {
      await adminService.updateStaffStatus(member.id, workStatus);
      setMessage(`Đã cập nhật trạng thái nhân viên ${member.fullName} sang ${workStatus}.`);
      await loadStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái nhân viên.');
    }
  }

  return (
    <AdminShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Quản lý Nhân viên</h1>
      {error && <div className="ch-alert-error">{error}</div>}
      {message && <div className="ch-alert-success">{message}</div>}

      {loading ? (
        <div className="ch-admin-loading">Đang tải danh sách nhân viên...</div>
      ) : staff.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có hồ sơ nhân viên nào.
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
                <th>Trạng thái làm việc</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.staffCode}</strong>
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
                    <select
                      className="ch-select"
                      style={{ maxWidth: '150px' }}
                      value={s.workStatus}
                      onChange={(e) =>
                        void handleStatusChange(s, e.target.value as StaffWorkStatus)
                      }
                    >
                      <option value="ACTIVE">Hoạt động</option>
                      <option value="ON_LEAVE">Nghỉ phép</option>
                      <option value="SUSPENDED">Tạm đình chỉ</option>
                      <option value="INACTIVE">Ngừng hoạt động</option>
                    </select>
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
