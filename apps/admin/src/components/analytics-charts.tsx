'use client';

import Link from 'next/link';
import { useState } from 'react';

export interface DailyRevenuePoint {
  date: string;
  serviceRevenue: number;
  productRevenue: number;
  totalRevenue: number;
}

export interface DailyOrderPoint {
  date: string;
  serviceCount: number;
  productCount: number;
}

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  color: string;
  href?: string;
}

export interface RankBarItem {
  key: string;
  label: string;
  sublabel?: string;
  value: number;
  valueLabel: string;
  secondaryLabel?: string;
  color?: string;
}

export interface CustomerDatePoint {
  date: string;
  count: number;
}

function formatShortMoney(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}T`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}Tr`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(Math.round(val));
}

function formatVnd(val: number): string {
  return `${Math.round(val).toLocaleString('vi-VN')} đ`;
}

/* ==========================================================================
   1. REVENUE ANALYTICS (Interactive Area + Line Chart)
   ========================================================================== */
export function RevenueAnalyticsChart({ data }: { data: DailyRevenuePoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="ae-chart-empty">
        Chưa có dữ liệu doanh thu đã xác nhận (SUCCESS) trong khoảng thời gian đã chọn.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.totalRevenue, d.serviceRevenue, d.productRevenue)),
  );
  const w = 680;
  const h = 250;
  const padL = 56;
  const padR = 18;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xPos = (i: number) =>
    data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW;
  const yPos = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const totalLine = data.map((d, i) => `${xPos(i)},${yPos(d.totalRevenue)}`).join(' ');
  const serviceLine = data.map((d, i) => `${xPos(i)},${yPos(d.serviceRevenue)}`).join(' ');
  const productLine = data.map((d, i) => `${xPos(i)},${yPos(d.productRevenue)}`).join(' ');

  const areaPath =
    data.length > 1
      ? `M ${xPos(0)} ${padT + plotH} ` +
        data.map((d, i) => `L ${xPos(i)} ${yPos(d.totalRevenue)}`).join(' ') +
        ` L ${xPos(data.length - 1)} ${padT + plotH} Z`
      : '';

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];
  const labelStep = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div style={{ display: 'grid', gap: '12px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '10px', alignItems: 'center' }}>
        <div className="ae-legend">
          <span className="ae-legend-item">
            <span className="ae-legend-dot" style={{ background: '#0F766E' }} />
            Tổng doanh thu
          </span>
          <span className="ae-legend-item">
            <span className="ae-legend-dot" style={{ background: '#0284C7' }} />
            Dịch vụ
          </span>
          <span className="ae-legend-item">
            <span className="ae-legend-dot" style={{ background: '#16A34A' }} />
            Sản phẩm
          </span>
        </div>
      </div>

      {activePoint ? (
        <div className="ae-chart-tooltip">
          <span className="ae-mono" style={{ fontWeight: 700, color: '#99F6E4' }}>
            {activePoint.date}
          </span>
          <span>
            Tổng: <strong className="ae-mono">{formatVnd(activePoint.totalRevenue)}</strong>
          </span>
          <span>
            Dịch vụ: <strong className="ae-mono">{formatVnd(activePoint.serviceRevenue)}</strong>
          </span>
          <span>
            Sản phẩm: <strong className="ae-mono">{formatVnd(activePoint.productRevenue)}</strong>
          </span>
        </div>
      ) : null}

      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Biểu đồ doanh thu theo thời gian"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="aeRevArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F766E" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0F766E" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke={t === 0 ? '#CBD5E1' : '#E2E8F0'}
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#64748B"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatShortMoney(maxVal * t)}
              </text>
            </g>
          );
        })}

        {areaPath ? <path d={areaPath} fill="url(#aeRevArea)" /> : null}

        {data.length > 1 ? (
          <>
            <polyline
              fill="none"
              stroke="#0284C7"
              strokeWidth="2"
              strokeDasharray="4 3"
              points={serviceLine}
            />
            <polyline
              fill="none"
              stroke="#16A34A"
              strokeWidth="2"
              strokeDasharray="4 3"
              points={productLine}
            />
            <polyline
              fill="none"
              stroke="#0F766E"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={totalLine}
            />
          </>
        ) : null}

        {data.map((d, i) => {
          const cx = xPos(i);
          const cy = yPos(d.totalRevenue);
          const isHovered = hoveredIdx === i;
          return (
            <g
              key={d.date}
              onMouseEnter={() => setHoveredIdx(i)}
              style={{ cursor: 'pointer' }}
            >
              {isHovered ? (
                <line
                  x1={cx}
                  y1={padT}
                  x2={cx}
                  y2={padT + plotH}
                  stroke="#99F6E4"
                  strokeWidth="1.5"
                />
              ) : null}
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5.5 : 3.5}
                fill="#0F766E"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <rect
                x={cx - 14}
                y={padT}
                width="28"
                height={plotH}
                fill="transparent"
              >
                <title>{`${d.date} · Tổng: ${formatVnd(d.totalRevenue)}`}</title>
              </rect>
              {i % labelStep === 0 || i === data.length - 1 ? (
                <text
                  x={cx}
                  y={h - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#64748B"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {d.date.slice(5)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ==========================================================================
   2. ORDER ANALYTICS (Grouped / Stacked Bar Chart)
   ========================================================================== */
export function OrderAnalyticsChart({ data }: { data: DailyOrderPoint[] }) {
  const [mode, setMode] = useState<'grouped' | 'stacked'>('grouped');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="ae-chart-empty">
        Chưa có dữ liệu đơn hàng theo ngày trong khoảng thời gian đã chọn.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) =>
      mode === 'stacked'
        ? d.serviceCount + d.productCount
        : Math.max(d.serviceCount, d.productCount),
    ),
  );
  const w = 620;
  const h = 240;
  const padL = 42;
  const padR = 14;
  const padT = 16;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const slotW = plotW / Math.max(data.length, 1);
  const barW =
    mode === 'stacked'
      ? Math.min(28, Math.max(10, slotW * 0.45))
      : Math.min(18, Math.max(6, slotW * 0.3));

  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];
  const labelStep = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div style={{ display: 'grid', gap: '12px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
        <div className="ae-legend">
          <span className="ae-legend-item">
            <span className="ae-legend-dot" style={{ background: '#0F766E' }} />
            Đơn dịch vụ
          </span>
          <span className="ae-legend-item">
            <span className="ae-legend-dot" style={{ background: '#0284C7' }} />
            Đơn sản phẩm
          </span>
        </div>

        <div className="ae-range-bar" role="group" aria-label="Kiểu hiển thị biểu đồ đơn hàng">
          <button
            type="button"
            className={`ae-range-btn ${mode === 'grouped' ? 'is-active' : ''}`}
            style={{ padding: '4px 10px', fontSize: '12px' }}
            onClick={() => setMode('grouped')}
          >
            So sánh cột
          </button>
          <button
            type="button"
            className={`ae-range-btn ${mode === 'stacked' ? 'is-active' : ''}`}
            style={{ padding: '4px 10px', fontSize: '12px' }}
            onClick={() => setMode('stacked')}
          >
            Cột chồng
          </button>
        </div>
      </div>

      {activePoint ? (
        <div className="ae-chart-tooltip">
          <span className="ae-mono" style={{ fontWeight: 700, color: '#99F6E4' }}>
            {activePoint.date}
          </span>
          <span>
            Dịch vụ: <strong className="ae-mono">{activePoint.serviceCount}</strong>
          </span>
          <span>
            Sản phẩm: <strong className="ae-mono">{activePoint.productCount}</strong>
          </span>
          <span>
            Tổng: <strong className="ae-mono">{activePoint.serviceCount + activePoint.productCount}</strong>
          </span>
        </div>
      ) : null}

      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Biểu đồ số lượng đơn dịch vụ và đơn sản phẩm"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke={t === 0 ? '#CBD5E1' : '#E2E8F0'}
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#64748B"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = padL + i * slotW + slotW / 2;
          const sH = (d.serviceCount / maxVal) * plotH;
          const pH = (d.productCount / maxVal) * plotH;

          return (
            <g
              key={d.date}
              onMouseEnter={() => setHoveredIdx(i)}
              style={{ cursor: 'pointer' }}
            >
              {mode === 'stacked' ? (
                <>
                  <rect
                    x={cx - barW / 2}
                    y={padT + plotH - sH}
                    width={barW}
                    height={Math.max(0, sH)}
                    rx="3"
                    fill="#0F766E"
                  />
                  <rect
                    x={cx - barW / 2}
                    y={padT + plotH - sH - pH}
                    width={barW}
                    height={Math.max(0, pH)}
                    rx="3"
                    fill="#0284C7"
                  />
                </>
              ) : (
                <>
                  <rect
                    x={cx - barW - 2}
                    y={padT + plotH - sH}
                    width={barW}
                    height={Math.max(2, sH)}
                    rx="3"
                    fill="#0F766E"
                  />
                  <rect
                    x={cx + 2}
                    y={padT + plotH - pH}
                    width={barW}
                    height={Math.max(2, pH)}
                    rx="3"
                    fill="#0284C7"
                  />
                </>
              )}

              {i % labelStep === 0 || i === data.length - 1 ? (
                <text
                  x={cx}
                  y={h - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#64748B"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {d.date.slice(5)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ==========================================================================
   3. ORDER STATUS DISTRIBUTION (Interactive Donut Chart)
   ========================================================================== */
export function OrderStatusDonutChart({
  segments,
  centerLabel = 'Tổng đơn',
}: {
  segments: DonutSegment[];
  centerLabel?: string;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const filtered = segments.filter((s) => s.value > 0);
  const total = filtered.reduce((sum, s) => sum + s.value, 0);

  if (total === 0) {
    return (
      <div className="ae-chart-empty">
        Chưa có đơn hàng nào trong khoảng thời gian đã chọn.
      </div>
    );
  }

  const r = 58;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const activeSeg = filtered.find((s) => s.key === hoveredKey) ?? null;

  return (
    <div style={{ display: 'grid', gap: '16px', justifyItems: 'center' }}>
      <svg width="170" height="170" viewBox="0 0 170 170" role="img" aria-label={centerLabel}>
        <circle cx="85" cy="85" r={r} fill="none" stroke="#F1F5F9" strokeWidth="22" />
        {filtered.map((seg) => {
          const dash = (seg.value / total) * circ;
          const currentOffset = offset;
          offset += dash;
          const isHovered = hoveredKey === seg.key;
          return (
            <circle
              key={seg.key}
              cx="85"
              cy="85"
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={isHovered ? 26 : 22}
              strokeDasharray={`${Math.max(1, dash - 1.5)} ${circ}`}
              strokeDashoffset={-currentOffset}
              transform="rotate(-90 85 85)"
              style={{ cursor: 'pointer', transition: 'stroke-width 0.15s ease' }}
              onMouseEnter={() => setHoveredKey(seg.key)}
              onMouseLeave={() => setHoveredKey(null)}
            >
              <title>{`${seg.label}: ${seg.value} (${Math.round((seg.value / total) * 100)}%)`}</title>
            </circle>
          );
        })}

        <text x="85" y="81" textAnchor="middle" fontSize="22" fontWeight="800" fill="#0F172A" fontFamily="JetBrains Mono, monospace">
          {activeSeg ? activeSeg.value : total}
        </text>
        <text x="85" y="100" textAnchor="middle" fontSize="11" fontWeight="600" fill="#64748B">
          {activeSeg ? activeSeg.label : centerLabel}
        </text>
      </svg>

      <div style={{ display: 'grid', gap: '8px', width: '100%' }}>
        {filtered.map((seg) => {
          const pct = Math.round((seg.value / total) * 100);
          const content = (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '7px 10px',
                borderRadius: '9px',
                border: '1px solid var(--ae-border)',
                background: hoveredKey === seg.key ? 'var(--ae-primary-tint)' : 'var(--ae-bg)',
                fontSize: '13px',
              }}
              onMouseEnter={() => setHoveredKey(seg.key)}
              onMouseLeave={() => setHoveredKey(null)}
            >
              <span className="ae-legend-item">
                <span className="ae-legend-dot" style={{ background: seg.color }} />
                <span style={{ color: 'var(--ae-ink)', fontWeight: 600 }}>{seg.label}</span>
              </span>
              <span className="ae-mono" style={{ fontWeight: 700, color: 'var(--ae-ink)' }}>
                {seg.value}{' '}
                <span style={{ color: 'var(--ae-muted)', fontWeight: 500 }}>({pct}%)</span>
              </span>
            </div>
          );

          return seg.href ? (
            <Link key={seg.key} href={seg.href} style={{ textDecoration: 'none' }}>
              {content}
            </Link>
          ) : (
            <div key={seg.key}>{content}</div>
          );
        })}
      </div>
    </div>
  );
}

/* ==========================================================================
   4. HORIZONTAL RANKING BAR CHART (Top Services / Best Selling Products)
   ========================================================================== */
export function HorizontalRankBarChart({
  items,
  emptyLabel = 'Chưa có dữ liệu xếp hạng trong kỳ.',
}: {
  items: RankBarItem[];
  emptyLabel?: string;
}) {
  if (!items || items.length === 0) {
    return <div className="ae-chart-empty">{emptyLabel}</div>;
  }

  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <div style={{ display: 'grid', gap: '14px' }}>
      {items.map((item) => {
        const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
        return (
          <div key={item.key} style={{ display: 'grid', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'baseline' }}>
              <div style={{ minWidth: 0 }}>
                <strong style={{ fontSize: '13.5px', color: 'var(--ae-ink)', display: 'block' }}>
                  {item.label}
                </strong>
                {item.sublabel ? (
                  <span style={{ fontSize: '12px', color: 'var(--ae-muted)' }}>
                    {item.sublabel}
                  </span>
                ) : null}
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <strong className="ae-mono" style={{ fontSize: '13.5px', color: 'var(--ae-primary)', display: 'block' }}>
                  {item.valueLabel}
                </strong>
                {item.secondaryLabel ? (
                  <span className="ae-mono" style={{ fontSize: '12px', color: 'var(--ae-muted)' }}>
                    {item.secondaryLabel}
                  </span>
                ) : null}
              </div>
            </div>
            <div
              style={{
                height: '8px',
                borderRadius: '999px',
                background: '#F1F5F9',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background: item.color ?? '#0F766E',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   5. INVENTORY OVERVIEW (SKU Health Donut + Strict On-Hand / Reserved / Available)
   ========================================================================== */
export function InventoryOverviewChart({
  inStockCount,
  lowStockCount,
  outOfStockCount,
  totalOnHand,
  totalReserved,
  totalAvailable,
}: {
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalOnHand: number;
  totalReserved: number;
  totalAvailable: number;
}) {
  const totalSkus = inStockCount + lowStockCount + outOfStockCount;

  if (totalSkus === 0) {
    return (
      <div className="ae-chart-empty">
        Chưa có dữ liệu tồn kho SKU từ hệ thống.
      </div>
    );
  }

  const maxStock = Math.max(1, totalOnHand, totalReserved, totalAvailable);

  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      <OrderStatusDonutChart
        centerLabel="Tổng SKU"
        segments={[
          { key: 'in', label: 'Còn hàng ổn định', value: inStockCount, color: '#16A34A', href: '/inventory' },
          { key: 'low', label: 'Tồn kho thấp', value: lowStockCount, color: '#D97706', href: '/inventory' },
          { key: 'out', label: 'Hết hàng', value: outOfStockCount, color: '#DC2626', href: '/inventory' },
        ]}
      />

      <div
        style={{
          paddingTop: '14px',
          borderTop: '1px solid var(--ae-border)',
          display: 'grid',
          gap: '10px',
        }}
      >
        <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ae-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Cơ cấu số lượng tồn kho (tách bạch)
        </div>
        {[
          { label: 'Tồn thực tế (On-Hand)', value: totalOnHand, color: '#0F766E' },
          { label: 'Đang giữ chỗ (Reserved)', value: totalReserved, color: '#D97706' },
          { label: 'Khả dụng bán (Available)', value: totalAvailable, color: '#0284C7' },
        ].map((row) => (
          <div key={row.label} style={{ display: 'grid', gap: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: 'var(--ae-body)', fontWeight: 600 }}>{row.label}</span>
              <strong className="ae-mono" style={{ color: 'var(--ae-ink)' }}>
                {row.value.toLocaleString('vi-VN')}
              </strong>
            </div>
            <div style={{ height: '7px', borderRadius: '999px', background: '#F1F5F9', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${Math.max(row.value > 0 ? 4 : 0, Math.round((row.value / maxStock) * 100))}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background: row.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==========================================================================
   6. CUSTOMER GROWTH CHART (Area/Line Chart from real User createdAt)
   ========================================================================== */
export function CustomerGrowthChart({ data }: { data: CustomerDatePoint[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="ae-chart-empty">
        Chưa có đủ dữ liệu mốc thời gian đăng ký khách hàng để hiển thị xu hướng.
      </div>
    );
  }

  const maxVal = Math.max(1, ...data.map((d) => d.count));
  const w = 520;
  const h = 190;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const xPos = (i: number) =>
    data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW;
  const yPos = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const points = data.map((d, i) => `${xPos(i)},${yPos(d.count)}`).join(' ');
  const areaPath =
    data.length > 1
      ? `M ${xPos(0)} ${padT + plotH} ` +
        data.map((d, i) => `L ${xPos(i)} ${yPos(d.count)}`).join(' ') +
        ` L ${xPos(data.length - 1)} ${padT + plotH} Z`
      : '';
  const step = Math.max(1, Math.ceil(data.length / 6));

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Biểu đồ khách hàng mới theo thời gian">
      <defs>
        <linearGradient id="aeCustArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0284C7" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#0284C7" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {[0, 0.5, 1].map((t) => {
        const y = padT + plotH * (1 - t);
        return (
          <g key={t}>
            <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
            <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10.5" fill="#64748B" fontFamily="JetBrains Mono, monospace">
              {Math.round(maxVal * t)}
            </text>
          </g>
        );
      })}

      {areaPath ? <path d={areaPath} fill="url(#aeCustArea)" /> : null}
      {data.length > 1 ? (
        <polyline fill="none" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" points={points} />
      ) : null}

      {data.map((d, i) => (
        <g key={d.date}>
          <circle cx={xPos(i)} cy={yPos(d.count)} r="3.5" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5">
            <title>{`${d.date}: ${d.count} khách hàng mới`}</title>
          </circle>
          {i % step === 0 || i === data.length - 1 ? (
            <text x={xPos(i)} y={h - 8} textAnchor="middle" fontSize="10.5" fill="#64748B" fontFamily="JetBrains Mono, monospace">
              {d.date.slice(5)}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  );
}

/* Backwards-compatible aliases */
export const RevenueAreaChart = RevenueAnalyticsChart;
export function HorizontalBreakdownBars({
  items,
}: {
  items: Array<{ label: string; count: number; color?: string; subtext?: string }>;
}) {
  return (
    <HorizontalRankBarChart
      items={items.map((it) => ({
        key: it.label,
        label: it.label,
        value: it.count,
        valueLabel: String(it.count),
        secondaryLabel: it.subtext,
        color: it.color ?? '#0F766E',
      }))}
    />
  );
}
