'use client';

import { useEffect, useState } from 'react';
import type { StaffAvailabilityDto } from '@cleanhome/contracts';
import { StaffShell } from '@/components/staff-shell';
import { staffService } from '@/services/staff.service';

const DAY_LABELS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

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
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Lịch làm việc cá nhân</h1>

      {error && <div className="ch-alert-error">{error}</div>}

      {loading ? (
        <div className="ch-staff-loading">Đang tải lịch làm việc...</div>
      ) : slots.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có khung giờ làm việc nào được cấu hình.
          </p>
        </div>
      ) : (
        <div className="ch-grid-2">
          {slots.map((slot) => (
            <div key={slot.id} className="ch-card">
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <strong>
                  {slot.dayOfWeek !== null
                    ? (DAY_LABELS[slot.dayOfWeek] ?? `Ngày ${slot.dayOfWeek}`)
                    : (slot.specificDate ?? 'Lịch cụ thể')}
                </strong>
                <span className="ch-badge">{slot.availabilityStatus}</span>
              </div>
              <div className="ch-muted" style={{ marginTop: '6px' }}>
                Ca làm: {slot.startTime} - {slot.endTime}
              </div>
            </div>
          ))}
        </div>
      )}
    </StaffShell>
  );
}
