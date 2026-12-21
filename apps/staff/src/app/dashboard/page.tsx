'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { StaffAssignmentDto, StaffProfileDto } from '@cleanhome/contracts';
import { StatusBadge, UiLoader } from '@cleanhome/ui';
import { StaffShell } from '@/components/staff-shell';
import { staffService } from '@/services/staff.service';

export default function StaffDashboardPage() {
  const [profile, setProfile] = useState<StaffProfileDto | null>(null);
  const [jobs, setJobs] = useState<StaffAssignmentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [me, jobsRes] = await Promise.all([
          staffService.getMyProfile(),
          staffService.listMyJobs({ page: 1, limit: 50 }),
        ]);
        if (!active) return;
        setProfile(me);
        setJobs(jobsRes.items);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    return {
      total: jobs.length,
      today: jobs.filter((j) => j.scheduledStartAt.slice(0, 10) === todayStr).length,
      inProgress: jobs.filter((j) => j.scheduleStatus === 'IN_PROGRESS').length,
      completed: jobs.filter((j) => j.scheduleStatus === 'COMPLETED').length,
    };
  }, [jobs]);

  const nextJob = useMemo(
    () =>
      jobs.find(
        (j) =>
          j.scheduleStatus === 'IN_PROGRESS' ||
          j.scheduleStatus === 'ASSIGNED' ||
          j.scheduleStatus === 'ACCEPTED',
      ) ?? null,
    [jobs],
  );

  const recentJobs = useMemo(() => jobs.slice(0, 6), [jobs]);

  return (
    <StaffShell>
      <div className="ch-staff-v2-head">
        <div>
          <span className="ch-staff-v2-eyebrow">Bàn làm việc nhân viên</span>
          <h1 style={{ margin: '2px 0 4px', fontSize: '22px', fontWeight: 800 }}>
            Xin chào, {profile?.fullName ?? 'Nhân viên'}
          </h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            {profile?.serviceZone ? `Khu vực: ${profile.serviceZone} · ` : ''}Theo dõi ca làm và cập
            nhật tiến độ trực tiếp.
          </p>
        </div>
        <Link href="/jobs" className="ch-btn ch-btn-secondary">
          Tất cả công việc
        </Link>
      </div>

      {error && <div className="ch-alert-error">{error}</div>}

      {loading ? (
        <div className="ch-staff-loading">
          <UiLoader label="Đang tải tổng quan..." />
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {/* Dark Navy Focus Card (Linear/Todoist Focus Hero) */}
          <section className="ch-staff-v2-focus-card">
            <div className="ch-staff-v2-focus-top">
              <span className="ch-staff-v2-focus-tag">CÔNG VIỆC TIẾP THEO</span>
              {nextJob ? <StatusBadge status={nextJob.scheduleStatus} /> : null}
            </div>
            {nextJob ? (
              <div className="ch-staff-v2-focus-body">
                <div>
                  <strong className="ch-staff-v2-focus-code">{nextJob.serviceOrderCode}</strong>
                  <div className="ch-staff-v2-focus-time">
                    {new Date(nextJob.scheduledStartAt).toLocaleString('vi-VN')}
                  </div>
                </div>
                <Link href={`/jobs/${nextJob.id}`} className="ch-staff-v2-focus-cta">
                  Mở công việc →
                </Link>
              </div>
            ) : (
              <div className="ch-staff-v2-focus-body">
                <span style={{ fontSize: '14px', color: '#cbd5e1' }}>
                  Hiện không có công việc đang chờ thực hiện.
                </span>
                <Link href="/schedule" className="ch-staff-v2-focus-cta">
                  Xem lịch làm việc →
                </Link>
              </div>
            )}
          </section>

          <div className="ch-stat-grid" style={{ marginBottom: 0 }}>
            <div className="ch-stat-card ch-staff-v2-stat">
              <div className="ch-stat-label">Tổng công việc</div>
              <div className="ch-stat-value">{stats.total}</div>
            </div>
            <div className="ch-stat-card ch-staff-v2-stat is-info">
              <div className="ch-stat-label">Ca hôm nay</div>
              <div className="ch-stat-value">{stats.today}</div>
            </div>
            <div className="ch-stat-card ch-staff-v2-stat is-warn">
              <div className="ch-stat-label">Đang thực hiện</div>
              <div className="ch-stat-value">{stats.inProgress}</div>
            </div>
            <div className="ch-stat-card ch-staff-v2-stat is-success">
              <div className="ch-stat-label">Đã hoàn thành</div>
              <div className="ch-stat-value">{stats.completed}</div>
            </div>
          </div>

          <section className="ch-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="ch-staff-v2-list-head">
              <h2>Hàng đợi công việc gần nhất</h2>
              <Link href="/jobs" style={{ fontSize: '13.5px', fontWeight: 600, color: '#1769aa' }}>
                Xem toàn bộ →
              </Link>
            </div>

            {recentJobs.length === 0 ? (
              <div style={{ padding: '20px' }}>
                <p className="ch-muted" style={{ margin: 0 }}>
                  Bạn chưa có công việc nào được phân công.
                </p>
              </div>
            ) : (
              <div className="ch-staff-v2-queue">
                {recentJobs.map((job) => (
                  <Link key={job.id} href={`/jobs/${job.id}`} className="ch-staff-v2-queue-row">
                    <div className="ch-staff-v2-queue-left">
                      <span
                        className={`ch-staff-v2-dot ${
                          job.scheduleStatus === 'COMPLETED'
                            ? 'is-done'
                            : job.scheduleStatus === 'IN_PROGRESS'
                              ? 'is-active'
                              : 'is-pending'
                        }`}
                      />
                      <div>
                        <strong className="ch-staff-v2-queue-code">{job.serviceOrderCode}</strong>
                        <div className="ch-muted" style={{ fontSize: '12.5px', marginTop: '2px' }}>
                          {new Date(job.scheduledStartAt).toLocaleString('vi-VN')}
                        </div>
                      </div>
                    </div>
                    <div className="ch-staff-v2-queue-right">
                      <StatusBadge status={job.scheduleStatus} />
                      <span className="ch-staff-v2-chevron">→</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </StaffShell>
  );
}
