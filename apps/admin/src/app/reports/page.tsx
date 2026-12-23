'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { translatePaymentMethod, translateStatusLabel, UiButton, UiLoader } from '@cleanhome/ui';
import {
  HorizontalRankBarChart,
  InventoryOverviewChart,
  OrderAnalyticsChart,
  OrderStatusDonutChart,
  RevenueAnalyticsChart,
} from '@/components/analytics-charts';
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

type ReportCategory = 'all' | 'revenue' | 'orders' | 'products' | 'services' | 'inventory';

const REPORT_TABS: Array<{ value: ReportCategory; label: string }> = [
  { value: 'all', label: 'Tổng hợp' },
  { value: 'revenue', label: 'Doanh thu' },
  { value: 'orders', label: 'Đơn hàng' },
  { value: 'services', label: 'Dịch vụ' },
  { value: 'products', label: 'Sản phẩm' },
  { value: 'inventory', label: 'Kho hàng' },
];

export default function AdminReportsPage() {
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [category, setCategory] = useState<ReportCategory>('all');
  const [orderAnalytics, setOrderAnalytics] = useState<OrderAnalyticsDto | null>(null);
  const [paymentAnalytics, setPaymentAnalytics] = useState<PaymentAnalyticsDto | null>(null);
  const [inventoryItems, setInventoryItems] = useState<InventoryItemDto[]>([]);
  const [lowStockItems, setLowStockItems] = useState<InventoryItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async (selectedRange: AnalyticsRange) => {
    setLoading(true);
    setError(null);
    try {
      const [ordAn, payAn, invRes, lowRes] = await Promise.all([
        adminService.getOrderAnalytics(selectedRange),
        adminService.getPaymentAnalytics(selectedRange),
        adminService.listInventory(1, 100).catch(() => ({ items: [] as InventoryItemDto[], meta: { total: 0 } })),
        adminService.listLowStock().catch(() => [] as InventoryItemDto[]),
      ]);
      setOrderAnalytics(ordAn);
      setPaymentAnalytics(payAn);
      setInventoryItems(invRes.items);
      setLowStockItems(lowRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu báo cáo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports(range);
  }, [loadReports, range]);

  const invSummary = useMemo(() => {
    let inStock = 0;
    let low = 0;
    let out = 0;
    let onHand = 0;
    let reserved = 0;
    let available = 0;
    for (const item of inventoryItems) {
      onHand += Number(item.quantityOnHand || 0);
      reserved += Number(item.quantityReserved || 0);
      available += Number(item.availableQuantity || 0);
      if (item.availableQuantity <= 0) out += 1;
      else if (item.availableQuantity <= item.minimumStockLevel) low += 1;
      else inStock += 1;
    }
    return { inStock, low: Math.max(low, lowStockItems.length), out, onHand, reserved, available };
  }, [inventoryItems, lowStockItems]);

  const show = (section: Exclude<ReportCategory, 'all'>) =>
    category === 'all' || category === section;

  return (
    <AdminShell>
      <div className="ae-page-head">
        <div>
          <span className="ae-eyebrow">Business Intelligence · Reports</span>
          <h1 className="ae-page-title">Báo cáo &amp; Phân tích kinh doanh</h1>
          <p className="ae-page-sub">
            Chỉ ghi nhận doanh thu từ giao dịch thanh toán thành công (SUCCESS); không cộng đơn hủy
            hoặc thanh toán thất bại.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <div className="ae-range-bar" role="group" aria-label="Khoảng thời gian báo cáo">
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
            onClick={() => void loadReports(range)}
          >
            Làm mới
          </UiButton>
        </div>
      </div>

      {/* Report Category Filter */}
      <div style={{ marginBottom: '20px' }}>
        <div className="ae-range-bar" role="tablist" aria-label="Nhóm báo cáo">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={category === tab.value}
              className={`ae-range-btn ${category === tab.value ? 'is-active' : ''}`}
              onClick={() => setCategory(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="ch-alert-error" role="alert" style={{ marginBottom: '16px' }}>
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="ae-card" style={{ padding: '48px', textAlign: 'center' }}>
          <UiLoader label="Đang tổng hợp báo cáo kinh doanh..." />
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {/* Revenue Report */}
          {show('revenue') ? (
            <section className="ae-card" style={{ display: 'grid', gap: '18px' }}>
              <div className="ae-card-head" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="ae-card-title">Báo cáo doanh thu (Revenue Reports)</h2>
                  <p className="ae-card-desc">
                    Tổng doanh thu thực nhận, doanh thu dịch vụ, sản phẩm và phương thức thanh toán
                  </p>
                </div>
              </div>

              <div className="ae-kpi-grid">
                <div className="ae-kpi-card">
                  <span className="ae-kpi-label">Tổng doanh thu (SUCCESS)</span>
                  <div className="ae-kpi-value ae-mono">
                    {(paymentAnalytics?.totalSuccessRevenue ?? 0).toLocaleString('vi-VN')} đ
                  </div>
                </div>
                <div className="ae-kpi-card">
                  <span className="ae-kpi-label">Doanh thu dịch vụ</span>
                  <div className="ae-kpi-value ae-mono" style={{ color: '#0284C7' }}>
                    {(paymentAnalytics?.serviceSuccessRevenue ?? 0).toLocaleString('vi-VN')} đ
                  </div>
                </div>
                <div className="ae-kpi-card">
                  <span className="ae-kpi-label">Doanh thu sản phẩm</span>
                  <div className="ae-kpi-value ae-mono" style={{ color: '#16A34A' }}>
                    {(paymentAnalytics?.productSuccessRevenue ?? 0).toLocaleString('vi-VN')} đ
                  </div>
                </div>
                <div className="ae-kpi-card">
                  <span className="ae-kpi-label">Tổng hoàn tiền</span>
                  <div className="ae-kpi-value ae-mono" style={{ color: '#DC2626' }}>
                    {(paymentAnalytics?.totalRefundedAmount ?? 0).toLocaleString('vi-VN')} đ
                  </div>
                </div>
              </div>

              <div className="ae-row-2-1" style={{ marginBottom: 0 }}>
                <RevenueAnalyticsChart data={paymentAnalytics?.dailyRevenue ?? []} />
                <div>
                  <h3 style={{ margin: '0 0 12px', fontSize: '14.5px', fontWeight: 700 }}>
                    Theo phương thức thanh toán
                  </h3>
                  <HorizontalRankBarChart
                    emptyLabel="Chưa có giao dịch theo phương thức trong kỳ."
                    items={(paymentAnalytics?.byMethod ?? []).map((m) => ({
                      key: m.methodCode,
                      label: translatePaymentMethod(m.methodCode),
                      sublabel: `${m.successCount}/${m.count} giao dịch thành công`,
                      value: Number(m.successAmount),
                      valueLabel: `${Number(m.successAmount).toLocaleString('vi-VN')} đ`,
                      color: m.methodCode === 'VNPAY' ? '#0F766E' : m.methodCode === 'CASH' ? '#16A34A' : '#0284C7',
                    }))}
                  />
                </div>
              </div>
            </section>
          ) : null}

          {/* Order Report */}
          {show('orders') ? (
            <section className="ae-card" style={{ display: 'grid', gap: '18px' }}>
              <div className="ae-card-head" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="ae-card-title">Báo cáo đơn hàng (Order Reports)</h2>
                  <p className="ae-card-desc">
                    Xu hướng đơn dịch vụ vs đơn sản phẩm và phân bổ trạng thái
                  </p>
                </div>
              </div>
              <div className="ae-row-2-1" style={{ marginBottom: 0 }}>
                <OrderAnalyticsChart data={orderAnalytics?.dailyOrders ?? []} />
                <OrderStatusDonutChart
                  centerLabel="Đơn dịch vụ"
                  segments={Object.entries(orderAnalytics?.serviceOrders.byStatus ?? {}).map(
                    ([k, v]) => ({
                      key: k,
                      label: translateStatusLabel(k),
                      value: v,
                      color: k === 'COMPLETED' ? '#16A34A' : k === 'CANCELLED' ? '#DC2626' : '#0F766E',
                    }),
                  )}
                />
              </div>
            </section>
          ) : null}

          {/* Service & Product Reports */}
          {show('services') || show('products') ? (
            <div className="ae-row-1-1" style={{ marginBottom: 0 }}>
              {show('services') ? (
                <section className="ae-card">
                  <div className="ae-card-head">
                    <div>
                      <h2 className="ae-card-title">Báo cáo dịch vụ (Service Reports)</h2>
                      <p className="ae-card-desc">
                        Tỷ lệ hoàn thành: {orderAnalytics?.serviceOrders.completionRate ?? 0}% · Tổng{' '}
                        {orderAnalytics?.serviceOrders.total ?? 0} đơn
                      </p>
                    </div>
                  </div>
                  <HorizontalRankBarChart
                    emptyLabel="Chưa có dữ liệu dịch vụ nổi bật trong kỳ."
                    items={(orderAnalytics?.serviceOrders.topServices ?? []).map((svc) => ({
                      key: svc.serviceName,
                      label: svc.serviceName,
                      value: svc.orderCount,
                      valueLabel: `${svc.orderCount} lượt đặt`,
                      secondaryLabel: `${Number(svc.revenue).toLocaleString('vi-VN')} đ`,
                      color: '#0F766E',
                    }))}
                  />
                </section>
              ) : null}

              {show('products') ? (
                <section className="ae-card">
                  <div className="ae-card-head">
                    <div>
                      <h2 className="ae-card-title">Báo cáo sản phẩm (Product Reports)</h2>
                      <p className="ae-card-desc">
                        Tổng {orderAnalytics?.productOrders.total ?? 0} đơn sản phẩm trong kỳ
                      </p>
                    </div>
                  </div>
                  <HorizontalRankBarChart
                    emptyLabel="Chưa có sản phẩm bán ra trong kỳ."
                    items={(orderAnalytics?.productOrders.topProducts ?? []).map((prod) => ({
                      key: prod.sku,
                      label: prod.productName,
                      sublabel: `SKU: ${prod.sku}`,
                      value: prod.quantitySold,
                      valueLabel: `SL bán: ${prod.quantitySold}`,
                      secondaryLabel: `${Number(prod.revenue).toLocaleString('vi-VN')} đ`,
                      color: '#0284C7',
                    }))}
                  />
                </section>
              ) : null}
            </div>
          ) : null}

          {/* Inventory Report */}
          {show('inventory') ? (
            <section className="ae-card" style={{ display: 'grid', gap: '16px' }}>
              <div className="ae-card-head" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="ae-card-title">Báo cáo tồn kho (Inventory Reports)</h2>
                  <p className="ae-card-desc">
                    Phân tách chính xác Stock On-Hand, Reserved Stock và Available Stock
                  </p>
                </div>
              </div>
              <div className="ae-row-1-1" style={{ marginBottom: 0 }}>
                <InventoryOverviewChart
                  inStockCount={invSummary.inStock}
                  lowStockCount={invSummary.low}
                  outOfStockCount={invSummary.out}
                  totalOnHand={invSummary.onHand}
                  totalReserved={invSummary.reserved}
                  totalAvailable={invSummary.available}
                />
                <div>
                  <h3 style={{ margin: '0 0 12px', fontSize: '14.5px', fontWeight: 700 }}>
                    Danh sách SKU cần nhập thêm ({lowStockItems.length})
                  </h3>
                  {lowStockItems.length === 0 ? (
                    <div className="ae-chart-empty">
                      Tất cả SKU hiện đều ở mức tồn kho an toàn.
                    </div>
                  ) : (
                    <div className="ae-table-wrap">
                      <table className="ae-table">
                        <thead>
                          <tr>
                            <th>SKU</th>
                            <th style={{ textAlign: 'right' }}>On-Hand</th>
                            <th style={{ textAlign: 'right' }}>Reserved</th>
                            <th style={{ textAlign: 'right' }}>Available</th>
                            <th style={{ textAlign: 'right' }}>Min</th>
                          </tr>
                        </thead>
                        <tbody>
                          {lowStockItems.slice(0, 10).map((it) => (
                            <tr key={it.sku}>
                              <td className="ae-mono" style={{ fontWeight: 700 }}>{it.sku}</td>
                              <td className="ae-mono" style={{ textAlign: 'right' }}>{it.quantityOnHand}</td>
                              <td className="ae-mono" style={{ textAlign: 'right', color: '#D97706' }}>{it.quantityReserved}</td>
                              <td className="ae-mono" style={{ textAlign: 'right', fontWeight: 700, color: it.availableQuantity <= 0 ? '#DC2626' : '#0F766E' }}>
                                {it.availableQuantity}
                              </td>
                              <td className="ae-mono" style={{ textAlign: 'right' }}>{it.minimumStockLevel}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </section>
          ) : null}
        </div>
      )}
    </AdminShell>
  );
}
