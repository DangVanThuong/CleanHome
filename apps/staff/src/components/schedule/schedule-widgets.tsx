'use client';

import Link from 'next/link';
import type { StaffAssignmentDto, StaffAvailabilityDto } from '@cleanhome/contracts';
import { JobStatusBadge, formatTimeVi } from '@/components/ui/staff-primitives';

export const WEEKDAY_LABELS = [
  { dayOfWeek: 1, short: 'T2', full: 'Thứ 2' },
  { dayOfWeek: 2, short: 'T3', full: 'Thứ 3' },
  { dayOfWeek: 3, short: 'T4', full: 'Thứ 4' },
  { dayOfWeek: 4, short: 'T5', full: 'Thứ 5' },
  { dayOfWeek: 5, short: 'T6', full: 'Thứ 6' },
  { dayOfWeek: 6, short: 'T7', full: 'Thứ 7' },
  { dayOfWeek: 0, short: 'CN', full: 'Chủ nhật' },
] as const;

export function getDayOfWeekLabel(dayOfWeek: number | null, specificDate: string | null): string {
  if (dayOfWeek !== null) {
    const found = WEEKDAY_LABELS.find((d) => d.dayOfWeek === dayOfWeek);
    return found ? found.full : `Ngày ${dayOfWeek}`;
  }
  return specificDate ?? 'Lịch cụ thể';
}

export function ScheduleCalendar({
  selectedDay,
  onSelectDay,
  slots,
  jobs,
}: {
  selectedDay: number;
  onSelectDay: (dayOfWeek: number) => void;
  slots: StaffAvailabilityDto[];
  jobs: StaffAssignmentDto[];
}) {
  return (
    <div className="sw-week-strip" role="tablist" aria-label="Chọn ngày trong tuần">
      {WEEKDAY_LABELS.map((day) => {
        const hasSlot = slots.some(
          (s) => s.dayOfWeek === day.dayOfWeek && s.availabilityStatus === 'AVAILABLE',
        );
        const dayJobCount = jobs.filter(
          (j) =>
            new Date(j.scheduledStartAt).getDay() === day.dayOfWeek &&
            j.scheduleStatus !== 'CANCELLED',
        ).length;
        const active = selectedDay === day.dayOfWeek;

        return (
          <button
            key={day.dayOfWeek}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelectDay(day.dayOfWeek)}
            className={`sw-day-btn ${active ? 'is-active' : ''}`}
          >
            <span className="sw-day-name">{day.short}</span>
            <span className="sw-day-num sw-mono">{dayJobCount}</span>
            <span
              style={{
                fontSize: '10.5px',
                opacity: active ? 0.9 : 0.7,
              }}
            >
              {dayJobCount > 0 ? 'ca' : hasSlot ? 'rảnh' : 'nghỉ'}
            </span>
            {hasSlot || dayJobCount > 0 ? <span className="sw-day-dot" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function ScheduleCard({
  slot,
  job,
}: {
  slot?: StaffAvailabilityDto;
  job?: StaffAssignmentDto;
}) {
  if (job) {
    return (
      <article className="sw-card" style={{ padding: '16px 18px', display: 'grid', gap: '10px' }}>
        <div className="sw-job-head">
          <div>
            <span className="sw-mono" style={{ fontWeight: 800, fontSize: '15px' }}>
              {formatTimeVi(job.scheduledStartAt)} – {formatTimeVi(job.scheduledEndAt)}
            </span>
            <span style={{ marginLeft: '10px', fontSize: '13px', color: 'var(--sw-muted)' }}>
              {new Date(job.scheduledStartAt).toLocaleDateString('vi-VN')}
            </span>
          </div>
          <JobStatusBadge status={job.scheduleStatus} />
        </div>
        <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--sw-ink)' }}>
          Mã đơn: <span className="sw-mono">{job.serviceOrderCode}</span>
        </div>
        <div style={{ fontSize: '13.5px', color: 'var(--sw-muted)' }}>
          {job.customerAddressSummary || 'Địa chỉ theo đơn dịch vụ'}
        </div>
        <div>
          <Link href={`/jobs/${job.id}`} className="sw-btn sw-btn-secondary sw-btn-sm">
            Mở chi tiết công việc →
          </Link>
        </div>
      </article>
    );
  }

  if (slot) {
    return (
      <article
        className="sw-card"
        style={{
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <strong style={{ fontSize: '15px', color: 'var(--sw-ink)' }}>
            {getDayOfWeekLabel(slot.dayOfWeek, slot.specificDate)}
          </strong>
          <div className="sw-mono" style={{ fontSize: '13.5px', color: 'var(--sw-muted)', marginTop: '2px' }}>
            Khung giờ làm việc: {slot.startTime} – {slot.endTime}
          </div>
          {slot.note ? (
            <div style={{ fontSize: '12.5px', color: 'var(--sw-muted)', marginTop: '4px' }}>
              Ghi chú: {slot.note}
            </div>
          ) : null}
        </div>
        <JobStatusBadge status={slot.availabilityStatus} />
      </article>
    );
  }

  return null;
}
