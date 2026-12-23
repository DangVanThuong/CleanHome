'use client';

import Link from 'next/link';
import type { StaffAssignmentDto } from '@cleanhome/contracts';
import {
  JobStatusBadge,
  computeDurationMinutes,
  formatDateVi,
  formatTimeVi,
} from '@/components/ui/staff-primitives';

export function JobCard({ job }: { job: StaffAssignmentDto }) {
  const duration = computeDurationMinutes(job.scheduledStartAt, job.scheduledEndAt);
  const noteCount = job.notes?.length ?? 0;

  const ctaLabel =
    job.scheduleStatus === 'IN_PROGRESS'
      ? 'Tiếp tục / Hoàn thành'
      : job.scheduleStatus === 'COMPLETED'
        ? 'Xem chi tiết'
        : job.scheduleStatus === 'CANCELLED'
          ? 'Xem thông tin'
          : 'Mở ca làm việc';

  const ctaClass =
    job.scheduleStatus === 'IN_PROGRESS' ||
    job.scheduleStatus === 'ASSIGNED' ||
    job.scheduleStatus === 'ACCEPTED'
      ? 'sw-btn sw-btn-primary sw-btn-sm'
      : 'sw-btn sw-btn-secondary sw-btn-sm';

  return (
    <article className="sw-job-card">
      <div style={{ display: 'grid', gap: '12px' }}>
        <div className="sw-job-head">
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--sw-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Đơn dịch vụ #{job.serviceOrderId}
            </div>
            <Link
              href={`/jobs/${job.id}`}
              className="sw-job-code sw-mono"
              style={{ textDecoration: 'none' }}
            >
              {job.serviceOrderCode}
            </Link>
          </div>
          <JobStatusBadge status={job.scheduleStatus} />
        </div>

        <div className="sw-job-rows">
          <div className="sw-job-row">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            <span>
              <strong>{formatDateVi(job.scheduledStartAt)}</strong> ·{' '}
              <span className="sw-mono">
                {formatTimeVi(job.scheduledStartAt)} – {formatTimeVi(job.scheduledEndAt)}
              </span>
              {duration > 0 ? (
                <span style={{ color: 'var(--sw-muted)' }}> ({duration} phút)</span>
              ) : null}
            </span>
          </div>

          <div className="sw-job-row">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>{job.customerAddressSummary || 'Địa chỉ khách hàng theo đơn dịch vụ'}</span>
          </div>
        </div>
      </div>

      <div className="sw-job-foot">
        <span style={{ fontSize: '12.5px', color: 'var(--sw-muted)' }}>
          {noteCount > 0 ? `${noteCount} ghi chú hiện trường` : 'Chưa có ghi chú'}
        </span>
        <Link href={`/jobs/${job.id}`} className={ctaClass}>
          {ctaLabel} →
        </Link>
      </div>
    </article>
  );
}
