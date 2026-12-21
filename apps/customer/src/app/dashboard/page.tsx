'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { ProductOrderDto, ServiceOrderDto } from '@cleanhome/contracts';
import { StatusBadge } from '@cleanhome/ui';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { ErrorState, Loading, PageContainer, SectionHeading } from '@/components/ui';
import { useAuth } from '@/hooks/use-auth';
import { orderService } from '@/services/order.service';

function formatVnd(amount: number | string): string {
  const num = typeof amount === 'string' ? Number(amount) : amount;
  return `${(Number.isFinite(num) ? num : 0).toLocaleString('vi-VN')} đ`;
}

function DashboardContent() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [serviceOrders, setServiceOrders] = useState<ServiceOrderDto[]>([]);
  const [productOrders, setProductOrders] = useState<ProductOrderDto[]>([]);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      setError(null);
      try {
        const [svcRes, prodRes] = await Promise.all([
          orderService.listMyServiceOrders({ page: 1, limit: 3 }),
          orderService.listMyProductOrders({ page: 1, limit: 3 }),
        ]);
        if (!active) return;
        setServiceOrders(svcRes.items);
        setProductOrders(prodRes.items);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title={`Xin chào, ${user?.email ?? 'Khách hàng'}`}
        subtitle="Quản lý tài khoản, địa chỉ và theo dõi đơn dịch vụ, đơn sản phẩm của bạn."
      />

      <div className="ch-card-grid" style={{ marginBottom: '24px' }}>
        <Link href="/profile" className="ch-card" style={{ textDecoration: 'none' }}>
          <h3 className="ch-card-title">Hồ sơ cá nhân</h3>
          <p className="ch-muted-note">Xem và cập nhật thông tin tài khoản</p>
        </Link>
        <Link href="/addresses" className="ch-card" style={{ textDecoration: 'none' }}>
          <h3 className="ch-card-title">Địa chỉ giao hàng</h3>
          <p className="ch-muted-note">Quản lý danh sách địa chỉ và địa chỉ mặc định</p>
        </Link>
        <Link href="/orders/services" className="ch-card" style={{ textDecoration: 'none' }}>
          <h3 className="ch-card-title">Đơn dịch vụ</h3>
          <p className="ch-muted-note">Theo dõi lịch đặt dịch vụ vệ sinh</p>
        </Link>
        <Link href="/orders/products" className="ch-card" style={{ textDecoration: 'none' }}>
          <h3 className="ch-card-title">Đơn sản phẩm</h3>
          <p className="ch-muted-note">Theo dõi đơn mua sản phẩm vệ sinh</p>
        </Link>
      </div>

      {loading ? (
        <Loading label="Đang tải đơn hàng gần đây..." />
      ) : error ? (
        <ErrorState message={error} />
      ) : (
        <div className="ch-detail-grid">
          <section className="ch-card">
            <div className="ch-card-header-row">
              <h2 className="ch-card-title">Đơn dịch vụ gần đây</h2>
              <Link href="/orders/services" className="ch-link">
                Xem tất cả
              </Link>
            </div>
            {serviceOrders.length === 0 ? (
              <p className="ch-muted-note">Bạn chưa có đơn dịch vụ nào.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {serviceOrders.map((order) => (
                  <div key={order.id} className="ch-summary-row">
                    <div>
                      <strong>{order.orderCode}</strong>
                      <div className="ch-muted-note">
                        {new Date(order.scheduledStartAt).toLocaleDateString('vi-VN')} -{' '}
                        <StatusBadge status={order.orderStatus} />
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong>{formatVnd(order.totalAmount)}</strong>
                      <div>
                        <Link href="/orders/services" className="ch-link">
                          Chi tiết
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="ch-card">
            <div className="ch-card-header-row">
              <h2 className="ch-card-title">Đơn sản phẩm gần đây</h2>
              <Link href="/orders/products" className="ch-link">
                Xem tất cả
              </Link>
            </div>
            {productOrders.length === 0 ? (
              <p className="ch-muted-note">Bạn chưa có đơn sản phẩm nào.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {productOrders.map((order) => (
                  <div key={order.id} className="ch-summary-row">
                    <div>
                      <strong>{order.orderCode}</strong>
                      <div className="ch-muted-note">
                        {new Date(order.createdAt).toLocaleDateString('vi-VN')} -{' '}
                        <StatusBadge status={order.orderStatus} />
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong>{formatVnd(order.totalAmount)}</strong>
                      <div>
                        <Link href={`/orders/products/${order.id}`} className="ch-link">
                          Chi tiết
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </PageContainer>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardContent />
    </ProtectedRoute>
  );
}
