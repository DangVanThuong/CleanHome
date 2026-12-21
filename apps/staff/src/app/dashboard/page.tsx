'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { StaffAssignmentDto, StaffProfileDto } from '@cleanhome/contracts';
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

  const recentJobs = useMemo(() => jobs.slice(0, 5), [jobs]);

  return (
    <StaffShell>
      <h1 style={{ margin: '0 0 4px', fontSize: '20px' }}>
        Xin chào, {profile?.fullName ?? 'Nhân viên'}
      </h1>
      <p className="ch-muted" style={{ margin: '0 0 16px' }}>
        Tổng quan công việc dịch vụ vệ sinh tại nhà (SERVICE_ORDER).
      </p>

      {error && <div className="ch-alert-error">{error}</div>}

      {loading ? (
        <div className="ch-staff-loading">Đang tải tổng quan...</div>
      ) : (
        <>
          <div className="ch-stat-grid">
            <div className="ch-stat-card">
              <div className="ch-stat-label">Tổng công việc</div>
              <div className="ch-stat-value">{stats.total}</div>
            </div>
            <div className="ch-stat-card">
              <div className="ch-stat-label">Hôm nay</div>
              <div className="ch-stat-value">{stats.today}</div>
            </div>
            <div className="ch-stat-card">
              <div className="ch-stat-label">Đang thực hiện</div>
              <div className="ch-stat-value">{stats.inProgress}</div>
            </div>
            <div className="ch-stat-card">
              <div className="ch-stat-label">Đã hoàn thành</div>
              <div className="ch-stat-value">{stats.completed}</div>
            </div>
          </div>

          <section className="ch-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '12px',
              }}
            >
              <h2 style={{ margin: 0, fontSize: '16px' }}>Công việc gần nhất</h2>
              <Link href="/jobs" style={{ fontSize: '14px', color: 'var(--ch-blue)' }}>
                Xem tất cả
              </Link>
            </div>

            {recentJobs.length === 0 ? (
              <p className="ch-muted">Bạn chưa có công việc nào được phân công.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {recentJobs.map((job) => (
                  <div
                    key={job.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      paddingBottom: '10px',
                      borderBottom: '1px solid var(--ch-border)',
                    }}
                  >
                    <div>
                      <strong>{job.serviceOrderCode}</strong>
                      <div className="ch-muted">
                        {new Date(job.scheduledStartAt).toLocaleString('vi-VN')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="ch-badge">{job.scheduleStatus}</span>
                      <Link href={`/jobs/${job.id}`} className="ch-btn ch-btn-secondary">
                        Chi tiết
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </StaffShell>
  );
}
