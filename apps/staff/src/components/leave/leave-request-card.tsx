'use client';

import type { StaffLeaveRequestDto } from '@cleanhome/contracts';
import {
  JobStatusBadge,
  formatDateTimeVi,
  formatDateVi,
} from '@/components/ui/staff-primitives';

function calcLeaveDays(startIso: string, endIso: string): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 1;
  return Math.max(1, Math.round((end - start) / 86_400_000) + 1);
}

export function LeaveRequestCard({ request }: { request: StaffLeaveRequestDto }) {
  const days = calcLeaveDays(request.startAt, request.endAt);

  return (
    <article className="sw-card" style={{ display: 'grid', gap: '10px' }}>
      <div className="sw-job-head">
        <div>
          <strong className="sw-mono" style={{ fontSize: '15px', color: 'var(--sw-ink)' }}>
            {formatDateVi(request.startAt)} → {formatDateVi(request.endAt)}
          </strong>
          <span
            style={{
              marginLeft: '10px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--sw-primary)',
              background: 'var(--sw-primary-tint)',
              padding: '2px 8px',
              borderRadius: '999px',
            }}
          >
            {days} ngày
          </span>
        </div>
        <JobStatusBadge status={request.status} />
      </div>

      <p style={{ margin: 0, fontSize: '14px', color: 'var(--sw-body)' }}>
        <strong style={{ color: 'var(--sw-ink)' }}>Lý do:</strong> {request.reason}
      </p>

      {request.reviewNote ? (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '10px',
            background: 'var(--sw-bg)',
            border: '1px solid var(--sw-border)',
            fontSize: '13px',
            color: 'var(--sw-body)',
          }}
        >
          <strong>Phản hồi quản trị:</strong> {request.reviewNote}
        </div>
      ) : null}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '14px',
          fontSize: '12px',
          color: 'var(--sw-muted)',
          paddingTop: '8px',
          borderTop: '1px solid var(--sw-border)',
        }}
      >
        <span>Gửi lúc: {formatDateTimeVi(request.createdAt)}</span>
        {request.reviewedAt ? <span>Duyệt lúc: {formatDateTimeVi(request.reviewedAt)}</span> : null}
      </div>
    </article>
  );
}
