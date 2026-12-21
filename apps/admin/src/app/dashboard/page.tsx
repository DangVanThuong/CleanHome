'use client';

import { useEffect, useState } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState({
    services: 0,
    products: 0,
    serviceOrders: 0,
    productOrders: 0,
    staff: 0,
    payments: 0,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [svc, prod, svcOrd, prodOrd, staffRes, payRes] = await Promise.all([
          adminService.listServices(1, 1),
          adminService.listProducts(1, 1),
          adminService.listServiceOrders(1, 1),
          adminService.listProductOrders(1, 1),
          adminService.listStaff(1, 1),
          adminService.listPayments(1, 1),
        ]);
        if (!active) return;
        setCounts({
          services: svc.meta.total,
          products: prod.meta.total,
          serviceOrders: svcOrd.meta.total,
          productOrders: prodOrd.meta.total,
          staff: staffRes.meta.total,
          payments: payRes.meta.total,
        });
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan.');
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
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Tổng quan hệ thống</h1>
      {error && <div className="ch-alert-error">{error}</div>}
      {loading ? (
        <div className="ch-admin-loading">Đang tải số liệu thực tế...</div>
      ) : (
        <div className="ch-stat-grid">
          <div className="ch-stat-card">
            <div className="ch-stat-label">Dịch vụ vệ sinh</div>
            <div className="ch-stat-value">{counts.services}</div>
          </div>
          <div className="ch-stat-card">
            <div className="ch-stat-label">Sản phẩm</div>
            <div className="ch-stat-value">{counts.products}</div>
          </div>
          <div className="ch-stat-card">
            <div className="ch-stat-label">Đơn dịch vụ</div>
            <div className="ch-stat-value">{counts.serviceOrders}</div>
          </div>
          <div className="ch-stat-card">
            <div className="ch-stat-label">Đơn sản phẩm</div>
            <div className="ch-stat-value">{counts.productOrders}</div>
          </div>
          <div className="ch-stat-card">
            <div className="ch-stat-label">Nhân viên</div>
            <div className="ch-stat-value">{counts.staff}</div>
          </div>
          <div className="ch-stat-card">
            <div className="ch-stat-label">Giao dịch thanh toán</div>
            <div className="ch-stat-value">{counts.payments}</div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
