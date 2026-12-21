'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  translatePaymentMethod,
  translateStatusLabel,
  UiButton,
  UiLoader,
  UiTooltip,
} from '@cleanhome/ui';
import { HorizontalBreakdownBars, RevenueAreaChart } from '@/components/analytics-charts';
import { AdminShell } from '@/components/admin-shell';
import {
  adminService,
  type AnalyticsRange,
  type OrderAnalyticsDto,
  type PaymentAnalyticsDto,
} from '@/services/admin.service';

const RANGE_OPTIONS: Array<{ value: AnalyticsRange; label: string }> = [
  { value: 'today', label: 'Hôm nay' },
  { value: '7d', label: '7 ngày' },
  { value: '30d', label: '30 ngày' },
  { value: 'month', label: 'Tháng này' },
  { value: 'year', label: 'Năm nay' },
];

export default function AdminDashboardPage() {
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [orderAnalytics, setOrderAnalytics] = useState<OrderAnalyticsDto | null>(null);
  const [paymentAnalytics, setPaymentAnalytics] = useState<PaymentAnalyticsDto | null>(null);
  const [totals, setTotals] = useState<{
    totalStaff: number;
    activeStaff: number;
    lowStockCount: number;
    outOfStockCount: number;
  }>({
    totalStaff: 0,
    activeStaff: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (selectedRange: AnalyticsRange) => {
    setLoading(true);
    setError(null);
    try {
      const [ordAn, payAn, staffRes, invRes, lowRes] = await Promise.all([
        adminService.getOrderAnalytics(selectedRange),
        adminService.getPaymentAnalytics(selectedRange),
        adminService.listStaff(1, 100).catch(() => ({ items: [], meta: { total: 0 } })),
        adminService.listInventory(1, 100).catch(() => ({ items: [], meta: { total: 0 } })),
        adminService.listLowStock().catch(() => []),
      ]);
      setOrderAnalytics(ordAn);
      setPaymentAnalytics(payAn);
      setTotals({
        totalStaff: staffRes.meta.total,
        activeStaff: staffRes.items.filter((s) => s.workStatus === 'ACTIVE').length,
        lowStockCount: lowRes.length,
        outOfStockCount: invRes.items.filter((i) => i.availableQuantity <= 0).length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân tích.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics(range);
  }, [loadAnalytics, range]);

  const serviceStatusBars = Object.entries(orderAnalytics?.serviceOrders.byStatus ?? {}).map(
    ([label, count]) => ({
      label: translateStatusLabel(label),
      count,
      color: '#1769aa',
    }),
  );

  const productStatusBars = Object.entries(orderAnalytics?.productOrders.byStatus ?? {}).map(
    ([label, count]) => ({
      label: translateStatusLabel(label),
      count,
      color: '#16a36a',
    }),
  );

  const paymentMethodBars = (paymentAnalytics?.byMethod ?? []).map((m) => ({
    label: translatePaymentMethod(m.methodCode),
    count: m.count,
    subtext: `${Number(m.successAmount).toLocaleString('vi-VN')} đ`,
    color: m.methodCode === 'VNPAY' ? '#1769aa' : m.methodCode === 'CASH' ? '#16a36a' : '#e9a23b',
  }));

  return (
    <AdminShell>
      <div className="ch-admin-v2-head">
        <div>
          <span className="ch-admin-v2-eyebrow">Bảng điều hành · CleanHome 2.0</span>
          <h1 style={{ margin: '2px 0 4px', fontSize: '24px', fontWeight: 800 }}>
            Tổng quan kinh doanh
          </h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Theo dõi doanh thu, tiến độ đơn dịch vụ, đơn sản phẩm và các đầu việc cần duyệt.
          </p>
        </div>

        <div className="ch-admin-v2-controls">
          <div className="ch-admin-v2-range-bar" role="group" aria-label="Khoảng thời gian">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`ch-admin-v2-range-btn ${range === opt.value ? 'is-active' : ''}`}
                onClick={() => setRange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <UiButton
            type="button"
            variant="secondary"
            size="sm"
            loading={loading}
            onClick={() => void loadAnalytics(range)}
          >
            Làm mới
          </UiButton>
        </div>
      </div>

      {error && <div className="ch-alert-error">{error}</div>}

      {loading ? (
        <div className="ch-admin-loading">
          <UiLoader label="Đang tải số liệu tổng quan..." />
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '20px' }}>
          <div className="ch-stat-grid" style={{ marginBottom: 0 }}>
            <Link
              href="/payments"
              className="ch-stat-card ch-admin-v2-kpi is-blue"
              style={{ textDecoration: 'none' }}
            >
              <div className="ch-stat-label">
                <UiTooltip content="Chỉ tính các giao dịch đã xác nhận thanh toán thành công trong kỳ">
                  <span>Tổng doanh thu đã thu ⓘ</span>
                </UiTooltip>
              </div>
              <div className="ch-stat-value ch-admin-v2-num">
                {(paymentAnalytics?.totalSuccessRevenue ?? 0).toLocaleString('vi-VN')} đ
              </div>
              <div className="ch-muted">Giao dịch đã hoàn tất</div>
            </Link>

            <Link
              href="/orders/services"
              className="ch-stat-card ch-admin-v2-kpi is-indigo"
              style={{ textDecoration: 'none' }}
            >
              <div className="ch-stat-label">Đơn dịch vụ</div>
              <div className="ch-stat-value ch-admin-v2-num">
                {orderAnalytics?.serviceOrders.total ?? 0}
              </div>
              <div className="ch-muted">
                Hoàn thành: {orderAnalytics?.serviceOrders.completionRate ?? 0}%
              </div>
            </Link>

            <Link
              href="/orders/products"
              className="ch-stat-card ch-admin-v2-kpi is-green"
              style={{ textDecoration: 'none' }}
            >
              <div className="ch-stat-label">Đơn sản phẩm</div>
              <div className="ch-stat-value ch-admin-v2-num">
                {orderAnalytics?.productOrders.total ?? 0}
              </div>
              <div className="ch-muted">Đơn mua hàng trực tuyến</div>
            </Link>

            <Link
              href="/payments"
              className="ch-stat-card ch-admin-v2-kpi is-amber"
              style={{ textDecoration: 'none' }}
            >
              <div className="ch-stat-label">Thanh toán chờ xác nhận</div>
              <div className="ch-stat-value ch-admin-v2-num">
                {paymentAnalytics?.pendingCount ?? 0}
              </div>
              <div className="ch-muted">Cần kiểm tra &amp; xác nhận</div>
            </Link>
          </div>

          {/* Asymmetric Bento Grid: Revenue Chart (2fr) + Action Center (1fr) */}
          <div className="ch-admin-v2-bento">
            <section className="ch-card ch-admin-v2-chart-card">
              <div className="ch-admin-v2-card-head">
                <div>
                  <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                    Biểu đồ doanh thu theo thời gian
                  </h2>
                  <span className="ch-muted" style={{ fontSize: '12.5px' }}>
                    So sánh doanh thu dịch vụ và đơn sản phẩm
                  </span>
                </div>
                <Link href="/reports" className="ch-admin-v2-text-link">
                  Xem báo cáo →
                </Link>
              </div>
              <RevenueAreaChart data={paymentAnalytics?.dailyRevenue ?? []} />
            </section>

            <section className="ch-card ch-admin-v2-action-card">
              <div className="ch-admin-v2-card-head">
                <div>
                  <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Cần xử lý ngay</h2>
                  <span className="ch-muted" style={{ fontSize: '12.5px' }}>
                    Tình trạng vận hành trực tiếp
                  </span>
                </div>
              </div>

              <div className="ch-admin-v2-action-list">
                <Link href="/orders/services" className="ch-admin-v2-action-row">
                  <span>Đơn dịch vụ chờ phân công</span>
                  <strong className="ch-admin-v2-pill is-warn">
                    {orderAnalytics?.serviceOrders.awaitingAssignment ?? 0}
                  </strong>
                </Link>
                <Link href="/orders/services" className="ch-admin-v2-action-row">
                  <span>Đơn dịch vụ đang thực hiện</span>
                  <strong className="ch-admin-v2-pill is-info">
                    {orderAnalytics?.serviceOrders.inProgress ?? 0}
                  </strong>
                </Link>
                <Link href="/payments" className="ch-admin-v2-action-row">
                  <span>Giao dịch chờ xác nhận</span>
                  <strong className="ch-admin-v2-pill is-warn">
                    {paymentAnalytics?.pendingCount ?? 0}
                  </strong>
                </Link>
                <Link href="/staff" className="ch-admin-v2-action-row">
                  <span>Nhân viên đang hoạt động</span>
                  <strong className="ch-admin-v2-pill is-ok">
                    {totals.activeStaff} / {totals.totalStaff}
                  </strong>
                </Link>
                <Link href="/inventory" className="ch-admin-v2-action-row">
                  <span>Sản phẩm sắp hết hàng</span>
                  <strong className="ch-admin-v2-pill is-warn">{totals.lowStockCount}</strong>
                </Link>
                <Link href="/inventory" className="ch-admin-v2-action-row">
                  <span>Sản phẩm đã hết hàng</span>
                  <strong className="ch-admin-v2-pill is-danger">{totals.outOfStockCount}</strong>
                </Link>
              </div>
            </section>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '16px',
            }}
          >
            <section className="ch-card">
              <h2 style={{ margin: '0 0 12px', fontSize: '15px' }}>Trạng thái đơn dịch vụ</h2>
              <HorizontalBreakdownBars items={serviceStatusBars} />
            </section>

            <section className="ch-card">
              <h2 style={{ margin: '0 0 12px', fontSize: '15px' }}>Trạng thái đơn sản phẩm</h2>
              <HorizontalBreakdownBars items={productStatusBars} />
            </section>

            <section className="ch-card">
              <h2 style={{ margin: '0 0 12px', fontSize: '15px' }}>Phương thức thanh toán</h2>
              <HorizontalBreakdownBars items={paymentMethodBars} />
              <div className="ch-muted" style={{ marginTop: '10px' }}>
                Thành công: {paymentAnalytics?.successCount ?? 0} · Thất bại:{' '}
                {paymentAnalytics?.failedCount ?? 0} · Hoàn tiền:{' '}
                {(paymentAnalytics?.totalRefundedAmount ?? 0).toLocaleString('vi-VN')} đ
              </div>
            </section>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '16px',
            }}
          >
            <section className="ch-card">
              <h2 style={{ margin: '0 0 12px', fontSize: '15px' }}>Dịch vụ được đặt nhiều nhất</h2>
              {(orderAnalytics?.serviceOrders.topServices ?? []).length === 0 ? (
                <p className="ch-muted">Chưa có dữ liệu đơn dịch vụ.</p>
              ) : (
                <div style={{ display: 'grid', gap: '10px' }}>
                  {orderAnalytics?.serviceOrders.topServices.map((svc) => (
                    <div
                      key={svc.serviceName}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '10px',
                        paddingBottom: '8px',
                        borderBottom: '1px solid var(--ch-border)',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: '14px' }}>{svc.serviceName}</strong>
                        <div className="ch-muted">{svc.orderCount} đơn</div>
                      </div>
                      <span style={{ fontWeight: 700, color: 'var(--ch-blue)' }}>
                        {Number(svc.revenue).toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="ch-card">
              <h2 style={{ margin: '0 0 12px', fontSize: '15px' }}>Sản phẩm bán chạy</h2>
              {(orderAnalytics?.productOrders.topProducts ?? []).length === 0 ? (
                <p className="ch-muted">Chưa có dữ liệu đơn sản phẩm.</p>
              ) : (
                <div style={{ display: 'grid', gap: '10px' }}>
                  {orderAnalytics?.productOrders.topProducts.map((prod) => (
                    <div
                      key={prod.sku}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '10px',
                        paddingBottom: '8px',
                        borderBottom: '1px solid var(--ch-border)',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: '14px' }}>{prod.productName}</strong>
                        <div className="ch-muted">
                          {prod.sku} · Đã bán {prod.quantitySold}
                        </div>
                      </div>
                      <span style={{ fontWeight: 700, color: 'var(--ch-blue)' }}>
                        {Number(prod.revenue).toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
