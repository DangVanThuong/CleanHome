'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { StaffAssignmentDto, StaffScheduleStatus } from '@cleanhome/contracts';
import { UiToggleSwitch } from '@cleanhome/ui';
import { StaffShell } from '@/components/staff-shell';
import { JobCard } from '@/components/jobs/job-card';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '@/components/ui/staff-primitives';
import { staffService } from '@/services/staff.service';

const STATUS_PILLS: Array<{ value: '' | StaffScheduleStatus; label: string }> = [
  { value: '', label: 'Tất cả' },
  { value: 'ASSIGNED', label: 'Đã phân công' },
  { value: 'IN_PROGRESS', label: 'Đang thực hiện' },
  { value: 'COMPLETED', label: 'Hoàn thành' },
  { value: 'CANCELLED', label: 'Đã hủy' },
];

export default function StaffJobsPage() {
  const [jobs, setJobs] = useState<StaffAssignmentDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | StaffScheduleStatus>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffService.listMyJobs({
        page,
        limit: 12,
        status: statusFilter || undefined,
      });
      setJobs(res.items);
      setTotalPages(Math.max(1, res.meta.totalPages || 1));
      setTotalCount(res.meta.total ?? res.items.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách công việc.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (activeOnly && (job.scheduleStatus === 'COMPLETED' || job.scheduleStatus === 'CANCELLED')) {
        return false;
      }
      if (!q) return true;
      const inCode = job.serviceOrderCode.toLowerCase().includes(q);
      const inAddress = (job.customerAddressSummary ?? '').toLowerCase().includes(q);
      const inNotes = (job.notes ?? []).some((n) => n.note.toLowerCase().includes(q));
      return inCode || inAddress || inNotes;
    });
  }, [jobs, activeOnly, searchQuery]);

  const hasActiveFilter = Boolean(statusFilter || searchQuery.trim() || activeOnly);

  function resetFilters() {
    setStatusFilter('');
    setSearchQuery('');
    setActiveOnly(false);
    setPage(1);
  }

  return (
    <StaffShell>
      <PageHeader
        eyebrow="Quản lý ca làm việc"
        title="Công việc của tôi"
        subtitle="Tìm kiếm nhanh mã đơn, địa chỉ và lọc theo trạng thái để thao tác tại hiện trường."
      />

      <section className="sw-toolbar" aria-label="Bộ lọc và tìm kiếm công việc">
        <div className="sw-toolbar-top">
          <div className="sw-search-wrap">
            <svg
              className="sw-search-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              className="sw-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã đơn, địa chỉ hoặc ghi chú..."
              aria-label="Tìm kiếm công việc"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <UiToggleSwitch
              id="staff-active-only-toggle"
              checked={activeOnly}
              onChange={setActiveOnly}
              label="Chỉ hiện việc chưa xong"
            />
            {hasActiveFilter ? (
              <button
                type="button"
                className="sw-btn sw-btn-secondary sw-btn-sm"
                onClick={resetFilters}
              >
                Xóa bộ lọc
              </button>
            ) : null}
          </div>
        </div>

        <div className="sw-pill-group" role="group" aria-label="Lọc theo trạng thái">
          {STATUS_PILLS.map((pill) => {
            const active = statusFilter === pill.value;
            return (
              <button
                key={pill.label}
                type="button"
                className={`sw-pill-btn ${active ? 'is-active' : ''}`}
                onClick={() => {
                  setStatusFilter(pill.value);
                  setPage(1);
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </section>

      {!loading && !error ? (
        <div
          style={{
            marginBottom: '12px',
            fontSize: '13px',
            color: 'var(--sw-muted)',
          }}
        >
          Hiển thị <strong style={{ color: 'var(--sw-ink)' }}>{filteredJobs.length}</strong> /{' '}
          {totalCount} công việc
        </div>
      ) : null}

      {loading ? (
        <LoadingState label="Đang tải danh sách công việc..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadJobs()} />
      ) : filteredJobs.length === 0 ? (
        <EmptyState
          title="Không có công việc nào phù hợp"
          description={
            hasActiveFilter
              ? 'Thử thay đổi từ khóa tìm kiếm hoặc bỏ lọc trạng thái để xem đầy đủ danh sách.'
              : 'Hiện chưa có công việc nào được phân công cho bạn.'
          }
          action={
            hasActiveFilter ? (
              <button type="button" className="sw-btn sw-btn-primary sw-btn-sm" onClick={resetFilters}>
                Xem tất cả công việc
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="sw-jobs-grid">
            {filteredJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>

          {totalPages > 1 ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                marginTop: '20px',
              }}
            >
              <button
                type="button"
                className="sw-btn sw-btn-secondary sw-btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ← Trang trước
              </button>
              <span className="sw-mono" style={{ fontSize: '13.5px', fontWeight: 700 }}>
                {page} / {totalPages}
              </span>
              <button
                type="button"
                className="sw-btn sw-btn-secondary sw-btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Trang sau →
              </button>
            </div>
          ) : null}
        </>
      )}
    </StaffShell>
  );
}
