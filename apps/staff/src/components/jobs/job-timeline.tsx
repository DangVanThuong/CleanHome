'use client';

import type { StaffAssignmentDto } from '@cleanhome/contracts';
import { formatDateTimeVi } from '@/components/ui/staff-primitives';

export function JobTimeline({ job }: { job: StaffAssignmentDto }) {
  const status = job.scheduleStatus;
  const isCancelled = status === 'CANCELLED';

  const step1Done =
    status === 'IN_PROGRESS' || status === 'COMPLETED';
  const step1Active = status === 'ASSIGNED' || status === 'ACCEPTED';

  const step2Done = status === 'COMPLETED';
  const step2Active = status === 'IN_PROGRESS';

  const step3Done = status === 'COMPLETED';

  if (isCancelled) {
    return (
      <div
        style={{
          padding: '14px 16px',
          borderRadius: '12px',
          background: 'var(--sw-danger-bg)',
          border: '1px solid var(--sw-danger-border)',
          color: '#991b1b',
          fontSize: '13.5px',
          fontWeight: 600,
        }}
      >
        Ca làm việc đã bị hủy · Cập nhật lúc {formatDateTimeVi(job.updatedAt)}
      </div>
    );
  }

  return (
    <div className="sw-timeline" aria-label="Tiến trình thực hiện ca làm việc">
      <div className={`sw-tl-step ${step1Done ? 'is-done' : step1Active ? 'is-active' : ''}`}>
        <strong>1. Đã phân công</strong>
        <span>Tạo lúc {formatDateTimeVi(job.createdAt)}</span>
      </div>
      <div className={`sw-tl-step ${step2Done ? 'is-done' : step2Active ? 'is-active' : ''}`}>
        <strong>2. Đang thực hiện</strong>
        <span>
          {step2Active
            ? `Đang triển khai (${formatDateTimeVi(job.updatedAt)})`
            : step2Done
              ? 'Đã hoàn tất thao tác hiện trường'
              : 'Chờ bấm Bắt đầu thực hiện'}
        </span>
      </div>
      <div className={`sw-tl-step ${step3Done ? 'is-done' : ''}`}>
        <strong>3. Hoàn thành</strong>
        <span>
          {step3Done
            ? `Hoàn tất lúc ${formatDateTimeVi(job.updatedAt)}`
            : 'Chờ xác nhận hoàn thành ca'}
        </span>
      </div>
    </div>
  );
}
