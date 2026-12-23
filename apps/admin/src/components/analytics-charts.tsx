'use client';

import { useState } from 'react';

interface RevenuePoint {
  date: string;
  serviceRevenue: number;
  productRevenue: number;
  totalRevenue: number;
}

export function RevenueAreaChart({ data }: { data: RevenuePoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <p className="ch-muted" style={{ padding: '24px 0', textAlign: 'center', margin: 0 }}>
        Chưa có giao dịch thanh toán thành công (SUCCESS) trong khoảng thời gian này.
      </p>
    );
  }

  const width = 640;
  const height = 220;
  const padX = 40;
  const padY = 20;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.totalRevenue, d.serviceRevenue, d.productRevenue)),
  );

  const getX = (idx: number) =>
    data.length === 1 ? padX + chartW / 2 : padX + (idx / (data.length - 1)) * chartW;
  const getY = (val: number) => padY + chartH - (val / maxVal) * chartH;

  const buildPath = (getter: (d: RevenuePoint) => number) =>
    data
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(getter(d)).toFixed(1)}`)
      .join(' ');

  const totalPath = buildPath((d) => d.totalRevenue);
  const servicePath = buildPath((d) => d.serviceRevenue);
  const productPath = buildPath((d) => d.productRevenue);

  const areaPath = `${totalPath} L ${getX(data.length - 1).toFixed(1)} ${(padY + chartH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padY + chartH).toFixed(1)} Z`;

  const activePoint = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          gap: '16px',
          flexWrap: 'wrap',
          marginBottom: '8px',
          fontSize: '12px',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: 12, height: 3, background: '#242A27', display: 'inline-block' }} />
          Tổng doanh thu
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: 12, height: 3, background: '#183F35', display: 'inline-block' }} />
          Dịch vụ
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              width: 12,
              height: 0,
              borderTop: '2px dashed #C95B3C',
              display: 'inline-block',
            }}
          />
          Sản phẩm
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        role="img"
        aria-label="Biểu đồ doanh thu theo thời gian"
      >
        {[0, 0.5, 1].map((ratio) => {
          const y = padY + chartH * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="#DFDDD4"
              strokeDasharray="3 3"
            />
          );
        })}

        <path d={areaPath} fill="#DCE8DC" fillOpacity="0.6" />
        <path d={totalPath} fill="none" stroke="#242A27" strokeWidth="2.5" />
        <path d={servicePath} fill="none" stroke="#183F35" strokeWidth="2" />
        <path d={productPath} fill="none" stroke="#C95B3C" strokeWidth="2" strokeDasharray="5 4" />

        {data.map((d, i) => (
          <g key={d.date}>
            <circle
              cx={getX(i)}
              cy={getY(d.totalRevenue)}
              r={hoverIdx === i ? 5.5 : 3.5}
              fill="#183F35"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          </g>
        ))}
      </svg>

      {activePoint ? (
        <div
          style={{
            marginTop: '8px',
            padding: '8px 12px',
            borderRadius: '8px',
            background: '#DCE8DC',
            fontSize: '12px',
            display: 'flex',
            gap: '16px',
            flexWrap: 'wrap',
            color: '#242A27',
          }}
        >
          <strong>Ngày {activePoint.date}:</strong>
          <span>Tổng: {activePoint.totalRevenue.toLocaleString('vi-VN')} đ</span>
          <span>Dịch vụ: {activePoint.serviceRevenue.toLocaleString('vi-VN')} đ</span>
          <span>Sản phẩm: {activePoint.productRevenue.toLocaleString('vi-VN')} đ</span>
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: '#58655F',
            marginTop: '4px',
          }}
        >
          <span>{data[0]?.date}</span>
          <span>{data[data.length - 1]?.date}</span>
        </div>
      )}
    </div>
  );
}

export function RevenueDonutChart({
  serviceRevenue,
  productRevenue,
}: {
  serviceRevenue: number;
  productRevenue: number;
}) {
  const total = Math.max(0, serviceRevenue) + Math.max(0, productRevenue);
  if (total <= 0) {
    return (
      <p className="ch-muted" style={{ padding: '20px 0', textAlign: 'center', margin: 0 }}>
        Chưa có dữ liệu cơ cấu doanh thu trong khoảng thời gian này.
      </p>
    );
  }
  const r = 54;
  const circ = 2 * Math.PI * r;
  const svcLen = (serviceRevenue / total) * circ;
  const prdLen = (productRevenue / total) * circ;
  const svcPct = Math.round((serviceRevenue / total) * 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
      <svg width="144" height="144" viewBox="0 0 144 144" role="img" aria-label="Tỷ trọng doanh thu">
        <circle cx="72" cy="72" r={r} fill="none" stroke="#DFDDD4" strokeWidth="20" />
        <circle
          cx="72"
          cy="72"
          r={r}
          fill="none"
          stroke="#183F35"
          strokeWidth="20"
          strokeDasharray={`${svcLen.toFixed(1)} ${circ.toFixed(1)}`}
          transform="rotate(-90 72 72)"
        />
        <circle
          cx="72"
          cy="72"
          r={r}
          fill="none"
          stroke="#C95B3C"
          strokeWidth="20"
          strokeDasharray={`${prdLen.toFixed(1)} ${circ.toFixed(1)}`}
          strokeDashoffset={(-svcLen).toFixed(1)}
          transform="rotate(-90 72 72)"
        />
        <text x="72" y="70" textAnchor="middle" fontSize="17" fontWeight="800" fill="#242A27">
          {svcPct}%
        </text>
        <text x="72" y="86" textAnchor="middle" fontSize="11" fontWeight="600" fill="#58655F">
          Dịch vụ
        </text>
      </svg>
      <div
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'space-around',
          fontSize: '12.5px',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <span>
          <strong style={{ color: '#183F35' }}>Dịch vụ:</strong>{' '}
          {serviceRevenue.toLocaleString('vi-VN')} đ
        </span>
        <span>
          <strong style={{ color: '#C95B3C' }}>Sản phẩm:</strong>{' '}
          {productRevenue.toLocaleString('vi-VN')} đ
        </span>
      </div>
    </div>
  );
}

export function HorizontalBreakdownBars({
  items,
  color = '#183F35',
}: {
  items: Array<{ label: string; count: number }>;
  color?: string;
}) {
  if (items.length === 0) {
    return <p className="ch-muted">Chưa có dữ liệu.</p>;
  }
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {items.map((item) => (
        <div key={item.label}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '13px',
              marginBottom: '3px',
            }}
          >
            <span>{item.label}</span>
            <strong>{item.count}</strong>
          </div>
          <div
            style={{
              height: '8px',
              background: '#EEF3EC',
              borderRadius: '999px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${Math.round((item.count / max) * 100)}%`,
                height: '100%',
                background: color,
                borderRadius: '999px',
                transition: 'width 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
