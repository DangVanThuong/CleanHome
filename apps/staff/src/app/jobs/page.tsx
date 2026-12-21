'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { StaffAssignmentDto, StaffScheduleStatus } from '@cleanhome/contracts';
import { StaffShell } from '@/components/staff-shell';
import { staffService } from '@/services/staff.service';

const STATUS_OPTIONS: Array<{ value: '' | StaffScheduleStatus; label: string }> = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'ASSIGNED', label: 'Đã phân công (ASSIGNED)' },
  { value: 'IN_PROGRESS', label: 'Đang thực hiện (IN_PROGRESS)' },
  { value: 'COMPLETED', label: 'Hoàn thành (COMPLETED)' },
  { value: 'CANCELLED', label: 'Đã hủy (CANCELLED)' },
];

export default function StaffJobsPage() {
  const [jobs, setJobs] = useState<StaffAssignmentDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | StaffScheduleStatus>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffService.listMyJobs({
        page,
        limit: 10,
        status: statusFilter || undefined,
      });
      setJobs(res.items);
      setTotalPages(res.meta.totalPages || 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách công việc.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  return (
    <StaffShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Công việc được phân công</h1>

      <div style={{ marginBottom: '14px', maxWidth: '280px' }}>
        <select
          className="ch-select"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as '' | StaffScheduleStatus);
            setPage(1);
          }}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.label} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="ch-alert-error">{error}</div>}

      {loading ? (
        <div className="ch-staff-loading">Đang tải danh sách công việc...</div>
      ) : jobs.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Không có công việc nào phù hợp.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {jobs.map((job) => (
            <article key={job.id} className="ch-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <strong>{job.serviceOrderCode}</strong>
                <span className="ch-badge">{job.scheduleStatus}</span>
              </div>
              <div className="ch-muted" style={{ marginTop: '6px' }}>
                Thời gian: {new Date(job.scheduledStartAt).toLocaleString('vi-VN')} -{' '}
                {new Date(job.scheduledEndAt).toLocaleTimeString('vi-VN')}
              </div>
              {job.notes && job.notes.length > 0 && (
                <div className="ch-muted" style={{ marginTop: '4px' }}>
                  Số ghi chú: {job.notes.length}
                </div>
              )}
              <div style={{ marginTop: '10px' }}>
                <Link href={`/jobs/${job.id}`} className="ch-btn ch-btn-primary">
                  Xem chi tiết &amp; xử lý
                </Link>
              </div>
            </article>
          ))}

          {totalPages > 1 && (
            <div
              style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '8px' }}
            >
              <button
                type="button"
                className="ch-btn ch-btn-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trang trước
              </button>
              <span style={{ alignSelf: 'center', fontSize: '14px' }}>
                {page} / {totalPages}
              </span>
              <button
                type="button"
                className="ch-btn ch-btn-secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Trang sau
              </button>
            </div>
          )}
        </div>
      )}
    </StaffShell>
  );
}
