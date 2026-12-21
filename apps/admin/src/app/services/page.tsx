'use client';

import { useEffect, useState } from 'react';
import type { CatalogServiceDto } from '@cleanhome/contracts';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminServicesPage() {
  const [services, setServices] = useState<CatalogServiceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await adminService.listServices(1, 50);
        if (!active) return;
        setServices(res.items);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể tải danh sách dịch vụ.');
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
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Quản lý Dịch vụ</h1>
      {error && <div className="ch-alert-error">{error}</div>}
      {loading ? (
        <div className="ch-admin-loading">Đang tải dịch vụ...</div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã DV</th>
                <th>Tên dịch vụ</th>
                <th>Giá cơ bản</th>
                <th>Thời lượng</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.code}</strong>
                  </td>
                  <td>{s.name}</td>
                  <td>{Number(s.basePrice).toLocaleString('vi-VN')} đ</td>
                  <td>{s.baseDurationMinutes} phút</td>
                  <td>
                    <span className="ch-badge">{s.status}</span>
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
