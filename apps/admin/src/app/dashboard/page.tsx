'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ProductOrderDto, ServiceOrderDto, UserProfileDto } from '@cleanhome/contracts';
import {
  StatusBadge,
  translateStatusLabel,
  UiButton,
  UiLoader,
  UiTooltip,
} from '@cleanhome/ui';
import {
  CustomerGrowthChart,
  HorizontalRankBarChart,
  InventoryOverviewChart,
  OrderAnalyticsChart,
  OrderStatusDonutChart,
  RevenueAnalyticsChart,
} from '@/components/analytics-charts';
import {
  IconClipboardList,
  IconCreditCard,
  IconPackage,
  IconShoppingBag,
  IconUserRound,
  IconUsers,
  IconWarehouse,
} from '@/components/admin-icons';
import { AdminShell } from '@/components/admin-shell';
import {
  adminService,
  type AnalyticsRange,
  type InventoryItemDto,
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

const STATUS_COLORS: Record<string, string> = {
  PENDING: '#D97706',
  PENDING_CONFIRMATION: '#D97706',
  CONFIRMED: '#0284C7',
  ASSIGNED: '#0F766E',
  IN_PROGRESS: '#0D9488',
  PACKING: '#0284C7',
  SHIPPING: '#0F766E',
  COMPLETED: '#16A34A',
  DELIVERED: '#16A34A',
  CANCELLED: '#DC2626',
};

interface RecentOrderRow {
  id: number;
  code: string;
  type: 'SERVICE' | 'PRODUCT';
  customer: string;
  amount: number;
  createdAt: string;
  status: string;
  href: string;
}

export default function AdminDashboardPage() {
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [statusTab, setStatusTab] = useState<'service' | 'product'>('service');
  const [lastUpdated, setLastUpdated] = useState<string>('');

  const [orderAnalytics, setOrderAnalytics] = useState<OrderAnalyticsDto | null>(null);
  const [paymentAnalytics, setPaymentAnalytics] = useState<PaymentAnalyticsDto | null>(null);
  const [inventoryItems, setInventoryItems] = useState<InventoryItemDto[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [customers, setCustomers] = useState<UserProfileDto[]>([]);
  const [totalStaff, setTotalStaff] = useState(0);
  const [activeStaff, setActiveStaff] = useState(0);
  const [recentOrders, setRecentOrders] = useState<RecentOrderRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (selectedRange: AnalyticsRange) => {
    setLoading(true);
    setError(null);
    try {
      const [ordAn, payAn, usersRes, staffRes, invRes, lowRes, svcOrdRes, prodOrdRes] =
        await Promise.all([
          adminService.getOrderAnalytics(selectedRange),
          adminService.getPaymentAnalytics(selectedRange),
          adminService.listUsers({ page: 1, limit: 100 }).catch(() => ({ items: [], meta: { total: 0 } })),
          adminService.listStaff(1, 100).catch(() => ({ items: [], meta: { total: 0 } })),
          adminService.listInventory(1, 100).catch(() => ({ items: [], meta: { total: 0 } })),
          adminService.listLowStock().catch(() => []),
          adminService.listServiceOrders(1, 6).catch(() => ({ items: [] as ServiceOrderDto[], meta: { total: 0 } })),
          adminService.listProductOrders(1, 6).catch(() => ({ items: [] as ProductOrderDto[], meta: { total: 0 } })),
        ]);

      setOrderAnalytics(ordAn);
      setPaymentAnalytics(payAn);
      setTotalCustomers(usersRes.meta.total);
      setCustomers(usersRes.items);
      setTotalStaff(staffRes.meta.total);
      setActiveStaff(staffRes.items.filter((s) => s.workStatus === 'ACTIVE').length);
      setInventoryItems(invRes.items);
      setLowStockCount(lowRes.length);

      const mergedRecent: RecentOrderRow[] = [
        ...svcOrdRes.items.map((o) => ({
          id: o.id,
          code: o.orderCode,
          type: 'SERVICE' as const,
          customer:
            o.address?.contactName ||
            o.items?.[0]?.serviceNameSnapshot ||
            `Khách hàng #${o.customerId}`,
          amount: Number(o.totalAmount ?? 0),
          createdAt: o.createdAt,
          status: o.orderStatus,
          href: '/orders/services',
        })),
        ...prodOrdRes.items.map((o) => ({
          id: o.id,
          code: o.orderCode,
          type: 'PRODUCT' as const,
          customer: o.address?.recipientName || `Khách hàng #${o.customerId}`,
          amount: Number(o.totalAmount ?? 0),
          createdAt: o.createdAt,
          status: o.orderStatus,
          href: '/orders/products',
        })),
      ]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 8);

      setRecentOrders(mergedRecent);
      setLastUpdated(
        new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân tích tổng quan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(range);
  }, [loadDashboard, range]);

  const inventoryMetrics = useMemo(() => {
    let outOfStock = 0;
    let lowStock = 0;
    let inStock = 0;
    let totalOnHand = 0;
    let totalReserved = 0;
    let totalAvailable = 0;

    for (const item of inventoryItems) {
      totalOnHand += Number(item.quantityOnHand || 0);
      totalReserved += Number(item.quantityReserved || 0);
      totalAvailable += Number(item.availableQuantity || 0);

      if (item.availableQuantity <= 0) {
        outOfStock += 1;
      } else if (item.availableQuantity <= item.minimumStockLevel) {
        lowStock += 1;
      } else {
        inStock += 1;
      }
    }

    return {
      outOfStock,
      lowStock: Math.max(lowStock, lowStockCount),
      inStock,
      totalOnHand,
      totalReserved,
      totalAvailable,
    };
  }, [inventoryItems, lowStockCount]);

  const statusSegments = useMemo(() => {
    const source =
      statusTab === 'service'
        ? orderAnalytics?.serviceOrders.byStatus ?? {}
        : orderAnalytics?.productOrders.byStatus ?? {};
    const targetHref = statusTab === 'service' ? '/orders/services' : '/orders/products';
    return Object.entries(source).map(([status, count]) => ({
      key: status,
      label: translateStatusLabel(status),
      value: count,
      color: STATUS_COLORS[status] ?? '#64748B',
      href: targetHref,
    }));
  }, [orderAnalytics, statusTab]);

  const customerGrowth = useMemo(() => {
    const countsByDate = new Map<string, number>();
    for (const u of customers) {
      const created = (u as unknown as { createdAt?: string }).createdAt;
      if (!created) continue;
      const day = created.slice(0, 10);
      countsByDate.set(day, (countsByDate.get(day) ?? 0) + 1);
    }
    return Array.from(countsByDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, count]) => ({ date, count }));
  }, [customers]);

  const pendingOrdersCount =
    (orderAnalytics?.serviceOrders.awaitingAssignment ?? 0) +
    (paymentAnalytics?.pendingCount ?? 0);

  return (
    <AdminShell>
      {/* Dashboard Header */}
      <div className="ae-page-head">
        <div>
          <span className="ae-eyebrow">Enterprise Analytics · CleanHome 2.0</span>
          <h1 className="ae-page-title">Tổng quan hoạt động kinh doanh</h1>
          <p className="ae-page-sub">
            Dữ liệu tổng hợp trực tiếp từ đơn dịch vụ, đơn sản phẩm, thanh toán và tồn kho.
            {lastUpdated ? ` · Cập nhật lúc ${lastUpdated}` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <div className="ae-range-bar" role="group" aria-label="Lọc khoảng thời gian">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`ae-range-btn ${range === opt.value ? 'is-active' : ''}`}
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
            onClick={() => void loadDashboard(range)}
          >
            Làm mới
          </UiButton>
          <Link href="/reports" className="ae-btn ae-btn-primary">
            Báo cáo chi tiết →
          </Link>
        </div>
      </div>

      {error ? (
        <div className="ch-alert-error" role="alert" style={{ marginBottom: '16px' }}>
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="ae-card" style={{ padding: '48px', textAlign: 'center' }}>
          <UiLoader label="Đang tải dữ liệu phân tích kinh doanh..." />
        </div>
      ) : (
        <>
          {/* 7 KPI Cards (Row 1: 4 Primary KPIs, Row 2: 3 Operational KPIs) */}
          <div className="ae-kpi-grid">
            <Link href="/payments" className="ae-kpi-card">
              <div className="ae-kpi-top">
                <span className="ae-kpi-label">
                  <UiTooltip content="Chỉ tính tổng các giao dịch thanh toán thành công (SUCCESS), không gồm đơn hủy hoặc thất bại.">
                    <span>Tổng doanh thu thực nhận ⓘ</span>
                  </UiTooltip>
                </span>
                <span className="ae-kpi-icon">
                  <IconCreditCard size={17} />
                </span>
              </div>
              <div className="ae-kpi-value ae-mono">
                {(paymentAnalytics?.totalSuccessRevenue ?? 0).toLocaleString('vi-VN')} đ
              </div>
              <div className="ae-kpi-foot">
                {paymentAnalytics?.successCount ?? 0} giao dịch thành công
              </div>
            </Link>

            <Link href="/orders/services" className="ae-kpi-card">
              <div className="ae-kpi-top">
                <span className="ae-kpi-label">Đơn dịch vụ</span>
                <span className="ae-kpi-icon">
                  <IconClipboardList size={17} />
                </span>
              </div>
              <div className="ae-kpi-value ae-mono">
                {orderAnalytics?.serviceOrders.total ?? 0}
              </div>
              <div className="ae-kpi-foot">
                Hoàn thành: {orderAnalytics?.serviceOrders.completionRate ?? 0}% · Đang làm:{' '}
                {orderAnalytics?.serviceOrders.inProgress ?? 0}
              </div>
            </Link>

            <Link href="/orders/products" className="ae-kpi-card">
              <div className="ae-kpi-top">
                <span className="ae-kpi-label">Đơn sản phẩm</span>
                <span className="ae-kpi-icon is-info">
                  <IconShoppingBag size={17} />
                </span>
              </div>
              <div className="ae-kpi-value ae-mono">
                {orderAnalytics?.productOrders.total ?? 0}
              </div>
              <div className="ae-kpi-foot">
                Doanh thu sản phẩm:{' '}
                {(paymentAnalytics?.productSuccessRevenue ?? 0).toLocaleString('vi-VN')} đ
              </div>
            </Link>

            <Link href="/customers" className="ae-kpi-card">
              <div className="ae-kpi-top">
                <span className="ae-kpi-label">Tổng khách hàng</span>
                <span className="ae-kpi-icon is-info">
                  <IconUserRound size={17} />
                </span>
              </div>
              <div className="ae-kpi-value ae-mono">{totalCustomers}</div>
              <div className="ae-kpi-foot">Tài khoản khách hàng trên hệ thống</div>
            </Link>
          </div>

          <div className="ae-kpi-grid-3">
            <Link href="/staff" className="ae-kpi-card">
              <div className="ae-kpi-top">
                <span className="ae-kpi-label">Tổng nhân viên</span>
                <span className="ae-kpi-icon">
                  <IconUsers size={17} />
                </span>
              </div>
              <div className="ae-kpi-value ae-mono">
                {activeStaff} / {totalStaff}
              </div>
              <div className="ae-kpi-foot">Đang hoạt động / Tổng nhân sự</div>
            </Link>

            <Link href="/orders/services" className="ae-kpi-card">
              <div className="ae-kpi-top">
                <span className="ae-kpi-label">Đơn &amp; giao dịch chờ xử lý</span>
                <span className="ae-kpi-icon is-warning">
                  <IconPackage size={17} />
                </span>
              </div>
              <div className="ae-kpi-value ae-mono">{pendingOrdersCount}</div>
              <div className="ae-kpi-foot">
                Chờ phân công: {orderAnalytics?.serviceOrders.awaitingAssignment ?? 0} · Chờ duyệt thanh toán:{' '}
                {paymentAnalytics?.pendingCount ?? 0}
              </div>
            </Link>

            <Link href="/inventory" className="ae-kpi-card">
              <div className="ae-kpi-top">
                <span className="ae-kpi-label">Cảnh báo tồn kho</span>
                <span className={`ae-kpi-icon ${inventoryMetrics.outOfStock > 0 ? 'is-danger' : 'is-warning'}`}>
                  <IconWarehouse size={17} />
                </span>
              </div>
              <div className="ae-kpi-value ae-mono">
                {inventoryMetrics.lowStock + inventoryMetrics.outOfStock}
              </div>
              <div className="ae-kpi-foot">
                Tồn thấp: {inventoryMetrics.lowStock} · Hết hàng: {inventoryMetrics.outOfStock}
              </div>
            </Link>
          </div>

          {/* Row 1: Revenue Analytics (2fr) + Order Status Distribution Donut (1fr) */}
          <div className="ae-row-2-1">
            <section className="ae-card">
              <div className="ae-card-head">
                <div>
                  <h2 className="ae-card-title">Revenue Analytics</h2>
                  <p className="ae-card-desc">
                    Xu hướng tổng doanh thu, doanh thu dịch vụ và sản phẩm theo thời gian
                  </p>
                </div>
                <Link href="/reports" className="ae-btn ae-btn-secondary" style={{ minHeight: '32px', fontSize: '12.5px' }}>
                  Báo cáo doanh thu →
                </Link>
              </div>
              <RevenueAnalyticsChart data={paymentAnalytics?.dailyRevenue ?? []} />
            </section>

            <section className="ae-card">
              <div className="ae-card-head">
                <div>
                  <h2 className="ae-card-title">Order Status Distribution</h2>
                  <p className="ae-card-desc">Cơ cấu trạng thái đơn thực tế</p>
                </div>
                <div className="ae-range-bar" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={statusTab === 'service'}
                    className={`ae-range-btn ${statusTab === 'service' ? 'is-active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => setStatusTab('service')}
                  >
                    Dịch vụ
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={statusTab === 'product'}
                    className={`ae-range-btn ${statusTab === 'product' ? 'is-active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => setStatusTab('product')}
                  >
                    Sản phẩm
                  </button>
                </div>
              </div>
              <OrderStatusDonutChart
                segments={statusSegments}
                centerLabel={statusTab === 'service' ? 'Đơn dịch vụ' : 'Đơn sản phẩm'}
              />
            </section>
          </div>

          {/* Row 2: Order Analytics Bar Chart + Inventory Overview */}
          <div className="ae-row-2-1">
            <section className="ae-card">
              <div className="ae-card-head">
                <div>
                  <h2 className="ae-card-title">Order Analytics</h2>
                  <p className="ae-card-desc">
                    So sánh số lượng đơn dịch vụ và đơn sản phẩm theo ngày
                  </p>
                </div>
              </div>
              <OrderAnalyticsChart data={orderAnalytics?.dailyOrders ?? []} />
            </section>

            <section className="ae-card">
              <div className="ae-card-head">
                <div>
                  <h2 className="ae-card-title">Inventory Overview</h2>
                  <p className="ae-card-desc">
                    Tình trạng SKU &amp; phân tách On-Hand / Reserved / Available
                  </p>
                </div>
                <Link href="/inventory" className="ae-btn ae-btn-secondary" style={{ minHeight: '32px', fontSize: '12.5px' }}>
                  Kho hàng →
                </Link>
              </div>
              <InventoryOverviewChart
                inStockCount={inventoryMetrics.inStock}
                lowStockCount={inventoryMetrics.lowStock}
                outOfStockCount={inventoryMetrics.outOfStock}
                totalOnHand={inventoryMetrics.totalOnHand}
                totalReserved={inventoryMetrics.totalReserved}
                totalAvailable={inventoryMetrics.totalAvailable}
              />
            </section>
          </div>

          {/* Row 3: Top Services + Best Selling Products */}
          <div className="ae-row-1-1">
            <section className="ae-card">
              <div className="ae-card-head">
                <div>
                  <h2 className="ae-card-title">Top Services</h2>
                  <p className="ae-card-desc">Dịch vụ được đặt nhiều nhất trong kỳ</p>
                </div>
                <Link href="/services" className="ae-btn ae-btn-secondary" style={{ minHeight: '32px', fontSize: '12.5px' }}>
                  Quản lý dịch vụ →
                </Link>
              </div>
              <HorizontalRankBarChart
                emptyLabel="Chưa có dữ liệu đơn dịch vụ trong kỳ."
                items={(orderAnalytics?.serviceOrders.topServices ?? []).map((svc) => ({
                  key: svc.serviceName,
                  label: svc.serviceName,
                  value: svc.orderCount,
                  valueLabel: `${svc.orderCount} đơn`,
                  secondaryLabel: `${Number(svc.revenue).toLocaleString('vi-VN')} đ`,
                  color: '#0F766E',
                }))}
              />
            </section>

            <section className="ae-card">
              <div className="ae-card-head">
                <div>
                  <h2 className="ae-card-title">Best Selling Products</h2>
                  <p className="ae-card-desc">Sản phẩm &amp; mã SKU biến thể bán chạy nhất</p>
                </div>
                <Link href="/products" className="ae-btn ae-btn-secondary" style={{ minHeight: '32px', fontSize: '12.5px' }}>
                  Quản lý sản phẩm →
                </Link>
              </div>
              <HorizontalRankBarChart
                emptyLabel="Chưa có dữ liệu sản phẩm bán ra trong kỳ."
                items={(orderAnalytics?.productOrders.topProducts ?? []).map((prod) => ({
                  key: prod.sku,
                  label: prod.productName,
                  sublabel: `SKU: ${prod.sku}`,
                  value: prod.quantitySold,
                  valueLabel: `Đã bán ${prod.quantitySold}`,
                  secondaryLabel: `${Number(prod.revenue).toLocaleString('vi-VN')} đ`,
                  color: '#0284C7',
                }))}
              />
            </section>
          </div>

          {/* Row 4: Customer Analytics + Recent Orders Table */}
          <div className="ae-row-2-1">
            <section className="ae-card">
              <div className="ae-card-head">
                <div>
                  <h2 className="ae-card-title">Recent Orders</h2>
                  <p className="ae-card-desc">Các đơn dịch vụ và đơn sản phẩm mới nhất</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <Link href="/orders/services" className="ae-btn ae-btn-secondary" style={{ minHeight: '32px', fontSize: '12.5px' }}>
                    Đơn dịch vụ
                  </Link>
                  <Link href="/orders/products" className="ae-btn ae-btn-secondary" style={{ minHeight: '32px', fontSize: '12.5px' }}>
                    Đơn sản phẩm
                  </Link>
                </div>
              </div>

              {recentOrders.length === 0 ? (
                <div className="ae-chart-empty">Chưa có đơn hàng gần đây.</div>
              ) : (
                <div className="ae-table-wrap">
                  <table className="ae-table">
                    <thead>
                      <tr>
                        <th>Mã đơn</th>
                        <th>Loại</th>
                        <th>Khách hàng / Dịch vụ</th>
                        <th style={{ textAlign: 'right' }}>Giá trị</th>
                        <th>Trạng thái</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map((row) => (
                        <tr key={`${row.type}-${row.id}`}>
                          <td className="ae-mono" style={{ fontWeight: 700, color: 'var(--ae-ink)' }}>
                            {row.code}
                          </td>
                          <td>
                            <span
                              className={`ae-pill ${row.type === 'SERVICE' ? 'ae-pill--primary' : 'ae-pill--info'}`}
                            >
                              {row.type === 'SERVICE' ? 'Dịch vụ' : 'Sản phẩm'}
                            </span>
                          </td>
                          <td>{row.customer}</td>
                          <td className="ae-mono" style={{ textAlign: 'right', fontWeight: 700 }}>
                            {row.amount.toLocaleString('vi-VN')} đ
                          </td>
                          <td>
                            <StatusBadge status={row.status} />
                          </td>
                          <td>
                            <Link
                              href={row.href}
                              style={{ color: 'var(--ae-primary)', fontWeight: 700, textDecoration: 'none', fontSize: '13px' }}
                            >
                              Chi tiết →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="ae-card">
              <div className="ae-card-head">
                <div>
                  <h2 className="ae-card-title">Customer Analytics</h2>
                  <p className="ae-card-desc">Xu hướng khách hàng đăng ký mới theo ngày</p>
                </div>
                <Link href="/customers" className="ae-btn ae-btn-secondary" style={{ minHeight: '32px', fontSize: '12.5px' }}>
                  Khách hàng →
                </Link>
              </div>
              <CustomerGrowthChart data={customerGrowth} />
            </section>
          </div>
        </>
      )}
    </AdminShell>
  );
}
