'use client';

import { useEffect, useState } from 'react';
import type { StaffProfileDto } from '@cleanhome/contracts';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffProfileDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await adminService.listStaff(1, 50);
        if (!active) return;
        setStaff(res.items);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể tải danh sách nhân viên.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AdminShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Quản lý Nhân viên</h1>
      {error && <div className="ch-alert-error">{error}</div>}
      {loading ? (
        <div className="ch-admin-loading">Đang tải danh sách nhân viên...</div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã NV</th>
                <th>Họ tên</th>
                <th>Email</th>
                <th>Số điện thoại</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.staffCode}</strong>
                  </td>
                  <td>{s.fullName}</td>
                  <td>{s.email}</td>
                  <td>{s.phone}</td>
                  <td>
                    <span className="ch-badge">{s.workStatus}</span>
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
