'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { StaffAssignmentDto, StaffProfileDto } from '@cleanhome/contracts';
import { StaffShell } from '@/components/staff-shell';
import { JobCard } from '@/components/jobs/job-card';
import {
  EmptyState,
  ErrorState,
  JobStatusBadge,
  LoadingState,
  PageHeader,
  StatCard,
  formatDateTimeVi,
  formatDateVi,
  formatTimeVi,
} from '@/components/ui/staff-primitives';
import { staffService } from '@/services/staff.service';

export default function StaffDashboardPage() {
  const [profile, setProfile] = useState<StaffProfileDto | null>(null);
  const [jobs, setJobs] = useState<StaffAssignmentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [me, jobsRes] = await Promise.all([
        staffService.getMyProfile(),
        staffService.listMyJobs({ page: 1, limit: 50 }),
      ]);
      setProfile(me);
      setJobs(jobsRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const todayKey = new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => {
    const total = jobs.length;
    const inProgress = jobs.filter((j) => j.scheduleStatus === 'IN_PROGRESS').length;
    const upcoming = jobs.filter(
      (j) => j.scheduleStatus === 'ASSIGNED' || j.scheduleStatus === 'ACCEPTED',
    ).length;
    const completed = jobs.filter((j) => j.scheduleStatus === 'COMPLETED').length;
    const todayCount = jobs.filter(
      (j) => j.scheduledStartAt.slice(0, 10) === todayKey && j.scheduleStatus !== 'CANCELLED',
    ).length;
    return { total, inProgress, upcoming, completed, todayCount };
  }, [jobs, todayKey]);

  const nextJob = useMemo(() => {
    const inProgressJob = jobs.find((j) => j.scheduleStatus === 'IN_PROGRESS');
    if (inProgressJob) return inProgressJob;
    const upcomingJobs = jobs
      .filter((j) => j.scheduleStatus === 'ASSIGNED' || j.scheduleStatus === 'ACCEPTED')
      .sort(
        (a, b) =>
          new Date(a.scheduledStartAt).getTime() - new Date(b.scheduledStartAt).getTime(),
      );
    return upcomingJobs[0] ?? null;
  }, [jobs]);

  const upcomingSchedule = useMemo(() => {
    return jobs
      .filter(
        (j) =>
          j.scheduleStatus === 'ASSIGNED' ||
          j.scheduleStatus === 'ACCEPTED' ||
          j.scheduleStatus === 'IN_PROGRESS',
      )
      .sort(
        (a, b) =>
          new Date(a.scheduledStartAt).getTime() - new Date(b.scheduledStartAt).getTime(),
      )
      .slice(0, 6);
  }, [jobs]);

  const recentActivities = useMemo(() => {
    return [...jobs]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 5);
  }, [jobs]);

  const todayLabel = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  return (
    <StaffShell>
      <PageHeader
        eyebrow={`Hôm nay · ${todayLabel}`}
        title={`Xin chào, ${profile?.fullName ?? 'Nhân viên'}`}
        subtitle={
          profile?.serviceZone
            ? `Khu vực phụ trách: ${profile.serviceZone} · ${stats.todayCount} ca làm trong ngày hôm nay`
            : 'Theo dõi lịch phân công, mở ca làm việc và cập nhật tiến độ hiện trường.'
        }
        action={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            {profile?.workStatus ? <JobStatusBadge status={profile.workStatus} /> : null}
            <Link href="/jobs" className="sw-btn sw-btn-primary sw-btn-sm">
              Tất cả công việc
            </Link>
          </div>
        }
      />

      {loading ? (
        <LoadingState label="Đang tải tổng quan ca làm việc..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadDashboard()} />
      ) : (
        <>
          {/* KPI Overview */}
          <div className="sw-stat-grid">
            <StatCard
              label="Tổng công việc"
              value={stats.total}
              hint={`${stats.todayCount} ca hôm nay`}
            />
            <StatCard
              label="Sắp thực hiện"
              value={stats.upcoming}
              tone="primary"
              hint="Đã phân công"
            />
            <StatCard
              label="Đang thực hiện"
              value={stats.inProgress}
              tone="warning"
              hint="Đang triển khai"
            />
            <StatCard
              label="Đã hoàn thành"
              value={stats.completed}
              tone="success"
              hint="Đã nghiệm thu"
            />
          </div>

          {/* Highlighted Next Job */}
          {nextJob ? (
            <section className="sw-next-job" aria-labelledby="next-job-heading">
              <div style={{ minWidth: 0, flex: '1 1 320px' }}>
                <span className="sw-next-job-eyebrow">
                  {nextJob.scheduleStatus === 'IN_PROGRESS'
                    ? 'Ca đang thực hiện hiện tại'
                    : 'Công việc tiếp theo cần thực hiện'}
                </span>
                <h2 id="next-job-heading" className="sw-mono">
                  {nextJob.serviceOrderCode}
                </h2>
                <div className="sw-next-job-meta">
                  <span>
                    {formatDateVi(nextJob.scheduledStartAt)} ·{' '}
                    <strong className="sw-mono">
                      {formatTimeVi(nextJob.scheduledStartAt)} – {formatTimeVi(nextJob.scheduledEndAt)}
                    </strong>
                  </span>
                  <span>{nextJob.customerAddressSummary || 'Địa chỉ theo đơn dịch vụ'}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <JobStatusBadge status={nextJob.scheduleStatus} />
                <Link href={`/jobs/${nextJob.id}`} className="sw-btn sw-btn-white">
                  {nextJob.scheduleStatus === 'IN_PROGRESS'
                    ? 'Cập nhật / Hoàn thành →'
                    : 'Mở ca làm việc →'}
                </Link>
              </div>
            </section>
          ) : null}

          <div className="sw-split-2">
            {/* Upcoming Schedule */}
            <section aria-labelledby="upcoming-jobs-heading">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '12px',
                  gap: '10px',
                }}
              >
                <h2 id="upcoming-jobs-heading" style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
                  Công việc sắp tới &amp; đang làm
                </h2>
                <Link
                  href="/schedule"
                  style={{ fontSize: '13px', fontWeight: 700, color: 'var(--sw-primary)', textDecoration: 'none' }}
                >
                  Xem lịch làm việc →
                </Link>
              </div>

              {upcomingSchedule.length === 0 ? (
                <EmptyState
                  title="Không có ca làm việc nào đang chờ"
                  description="Tất cả công việc đã hoàn thành hoặc chưa có ca mới được phân công."
                  action={
                    <Link href="/jobs" className="sw-btn sw-btn-secondary sw-btn-sm">
                      Xem lịch sử công việc
                    </Link>
                  }
                />
              ) : (
                <div style={{ display: 'grid', gap: '12px' }}>
                  {upcomingSchedule.map((job) => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
              )}
            </section>

            {/* Recent Activities */}
            <aside aria-labelledby="recent-activity-heading">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '12px',
                }}
              >
                <h2 id="recent-activity-heading" style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
                  Cập nhật gần đây
                </h2>
              </div>

              <div className="sw-card" style={{ padding: '16px' }}>
                {recentActivities.length === 0 ? (
                  <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--sw-muted)' }}>
                    Chưa có hoạt động gần đây.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: '12px' }}>
                    {recentActivities.map((job) => (
                      <Link
                        key={job.id}
                        href={`/jobs/${job.id}`}
                        style={{
                          textDecoration: 'none',
                          padding: '12px',
                          borderRadius: '10px',
                          border: '1px solid var(--sw-border)',
                          background: 'var(--sw-bg)',
                          display: 'grid',
                          gap: '6px',
                        }}
                      >
                        <div className="sw-job-head">
                          <strong className="sw-mono" style={{ fontSize: '13.5px', color: 'var(--sw-ink)' }}>
                            {job.serviceOrderCode}
                          </strong>
                          <JobStatusBadge status={job.scheduleStatus} />
                        </div>
                        <div style={{ fontSize: '12.5px', color: 'var(--sw-muted)' }}>
                          {job.notes?.[0]?.note || job.customerAddressSummary || 'Đơn dịch vụ được phân công'}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--sw-muted)' }}>
                          Cập nhật: {formatDateTimeVi(job.updatedAt)}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </StaffShell>
  );
}
