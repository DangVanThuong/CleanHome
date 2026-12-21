'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminReportsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    serviceOrdersCount: 0,
    productOrdersCount: 0,
    paidRevenue: 0,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [svcOrd, prodOrd, payRes] = await Promise.all([
          adminService.listServiceOrders(1, 100),
          adminService.listProductOrders(1, 100),
          adminService.listPayments(1, 100),
        ]);
        if (!active) return;
        const paidRevenue = payRes.items
          .filter((p) => p.status === 'SUCCESS')
          .reduce((sum, p) => sum + Number(p.amount), 0);
        setSummary({
          serviceOrdersCount: svcOrd.meta.total,
          productOrdersCount: prodOrd.meta.total,
          paidRevenue,
        });
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu báo cáo.');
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
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Báo cáo kinh doanh</h1>
      <p className="ch-muted" style={{ marginBottom: '16px' }}>
        Tổng hợp từ dữ liệu đơn hàng và giao dịch thanh toán thực tế (Backend chưa có Analytics
        Service riêng).
      </p>
      {error && <div className="ch-alert-error">{error}</div>}
      {loading ? (
        <div className="ch-admin-loading">Đang tổng hợp báo cáo...</div>
      ) : (
        <div className="ch-stat-grid">
          <div className="ch-stat-card">
            <div className="ch-stat-label">Tổng đơn dịch vụ</div>
            <div className="ch-stat-value">{summary.serviceOrdersCount}</div>
          </div>
          <div className="ch-stat-card">
            <div className="ch-stat-label">Tổng đơn sản phẩm</div>
            <div className="ch-stat-value">{summary.productOrdersCount}</div>
          </div>
          <div className="ch-stat-card">
            <div className="ch-stat-label">Doanh thu đã thu (SUCCESS)</div>
            <div className="ch-stat-value">{summary.paidRevenue.toLocaleString('vi-VN')} đ</div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
