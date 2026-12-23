'use client';

import Link from 'next/link';
import { useState } from 'react';

const SIZES = [
  { key: '1pn', label: '1 Phòng ngủ', base: 250000 },
  { key: '2pn', label: '2 Phòng ngủ', base: 360000 },
  { key: '3pn', label: '3 Phòng ngủ', base: 490000 },
  { key: 'house', label: 'Nhà phố', base: 680000 },
] as const;

export function QuickPriceEstimator() {
  const [size, setSize] = useState<(typeof SIZES)[number]['key']>('2pn');
  const [freq, setFreq] = useState<'once' | 'weekly'>('once');

  const current = SIZES.find((s) => s.key === size) ?? SIZES[1];
  const price = Math.round((current.base * (freq === 'weekly' ? 0.88 : 1)) / 1000) * 1000;

  return (
    <div className="ch-wb-estimator" aria-label="Ước tính nhanh chi phí dịch vụ">
      <div className="ch-wb-estimator-left">
        <span className="ch-wb-estimator-label">Ước tính nhanh:</span>
        <div className="ch-wb-pill-group">
          {SIZES.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSize(item.key)}
              className={`ch-wb-pill ${size === item.key ? 'is-selected' : ''}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="ch-wb-pill-group">
          <button
            type="button"
            onClick={() => setFreq('once')}
            className={`ch-wb-pill-soft ${freq === 'once' ? 'is-selected' : ''}`}
          >
            Một lần
          </button>
          <button
            type="button"
            onClick={() => setFreq('weekly')}
            className={`ch-wb-pill-soft ${freq === 'weekly' ? 'is-selected' : ''}`}
          >
            Định kỳ (-12%)
          </button>
        </div>
      </div>

      <div className="ch-wb-estimator-right">
        <div>
          <span className="ch-wb-estimator-sub">Giá trọn gói dự kiến</span>
          <strong className="ch-wb-estimator-price ch-mono">
            {price.toLocaleString('vi-VN')}đ
          </strong>
        </div>
        <Link href="/booking" className="ch-btn ch-btn-primary">
          Đặt gói này
        </Link>
      </div>
    </div>
  );
}
