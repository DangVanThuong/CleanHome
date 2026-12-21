'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { StaffAvailabilityDto } from '@cleanhome/contracts';
import { StatusBadge, UiLoader } from '@cleanhome/ui';
import { StaffShell } from '@/components/staff-shell';
import { staffService } from '@/services/staff.service';

const DAY_LABELS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function translateAvailability(status: string): string {
  const upper = status.toUpperCase();
  if (upper === 'AVAILABLE') return 'Sẵn sàng';
  if (upper === 'UNAVAILABLE') return 'Không khả dụng';
  if (upper === 'ON_LEAVE') return 'Nghỉ phép';
  return status;
}

export default function StaffSchedulePage() {
  const [slots, setSlots] = useState<StaffAvailabilityDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await staffService.getMySchedule();
        if (!active) return;
        setSlots(data);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể tải lịch làm việc.');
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
    <StaffShell>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '14px',
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 2px', fontSize: '20px' }}>Lịch làm việc</h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Khung giờ nhận việc vệ sinh tại nhà theo tuần
          </p>
        </div>
        <Link href="/leave-requests" className="ch-btn ch-btn-secondary">
          Xin nghỉ phép
        </Link>
      </div>

      {error && <div className="ch-alert-error">{error}</div>}

      {loading ? (
        <div className="ch-staff-loading">
          <UiLoader label="Đang tải lịch làm việc..." />
        </div>
      ) : slots.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có khung giờ làm việc nào được cấu hình.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '10px' }}>
          {slots.map((slot) => (
            <div
              key={slot.id}
              className="ch-card"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong style={{ fontSize: '15px', color: 'var(--ch-text)' }}>
                  {slot.dayOfWeek !== null
                    ? (DAY_LABELS[slot.dayOfWeek] ?? `Ngày ${slot.dayOfWeek}`)
                    : (slot.specificDate ?? 'Lịch cụ thể')}
                </strong>
                <div className="ch-muted" style={{ marginTop: '4px' }}>
                  Ca làm: {slot.startTime} – {slot.endTime}
                </div>
              </div>
              <StatusBadge
                status={slot.availabilityStatus === 'AVAILABLE' ? 'ACTIVE' : 'INACTIVE'}
                label={translateAvailability(slot.availabilityStatus)}
              />
            </div>
          ))}
        </div>
      )}
    </StaffShell>
  );
}
