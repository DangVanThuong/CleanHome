'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { StaffAssignmentDto, StaffAvailabilityDto } from '@cleanhome/contracts';
import { StaffShell } from '@/components/staff-shell';
import {
  ScheduleCalendar,
  ScheduleCard,
  WEEKDAY_LABELS,
} from '@/components/schedule/schedule-widgets';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '@/components/ui/staff-primitives';
import { staffService } from '@/services/staff.service';

type ViewMode = 'weekly' | 'daily';

export default function StaffSchedulePage() {
  const [slots, setSlots] = useState<StaffAvailabilityDto[]>([]);
  const [jobs, setJobs] = useState<StaffAssignmentDto[]>([]);
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDay());
  const [viewMode, setViewMode] = useState<ViewMode>('weekly');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [availData, jobsRes] = await Promise.all([
        staffService.getMySchedule(),
        staffService.listMyJobs({ page: 1, limit: 50 }),
      ]);
      setSlots(availData);
      setJobs(jobsRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lịch làm việc.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  const upcomingJobs = useMemo(() => {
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
      );
  }, [jobs]);

  const selectedDayMeta =
    WEEKDAY_LABELS.find((d) => d.dayOfWeek === selectedDay) ?? WEEKDAY_LABELS[0];

  const daySlots = useMemo(
    () => slots.filter((s) => s.dayOfWeek === selectedDay),
    [slots, selectedDay],
  );

  const dayJobs = useMemo(
    () =>
      jobs
        .filter(
          (j) =>
            new Date(j.scheduledStartAt).getDay() === selectedDay &&
            j.scheduleStatus !== 'CANCELLED',
        )
        .sort(
          (a, b) =>
            new Date(a.scheduledStartAt).getTime() - new Date(b.scheduledStartAt).getTime(),
        ),
    [jobs, selectedDay],
  );

  return (
    <StaffShell>
      <PageHeader
        eyebrow="Kế hoạch ca làm việc"
        title="Lịch làm việc"
        subtitle="Quan sát khung giờ làm việc cố định theo tuần và danh sách ca dịch vụ sắp tới."
        action={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <div className="sw-pill-group" role="group" aria-label="Chế độ xem lịch">
              <button
                type="button"
                className={`sw-pill-btn ${viewMode === 'weekly' ? 'is-active' : ''}`}
                onClick={() => setViewMode('weekly')}
              >
                Theo tuần
              </button>
              <button
                type="button"
                className={`sw-pill-btn ${viewMode === 'daily' ? 'is-active' : ''}`}
                onClick={() => setViewMode('daily')}
              >
                Theo ngày
              </button>
            </div>
            <Link href="/leave-requests" className="sw-btn sw-btn-secondary sw-btn-sm">
              Xin nghỉ phép
            </Link>
          </div>
        }
      />

      {loading ? (
        <LoadingState label="Đang tải lịch làm việc..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadSchedule()} />
      ) : (
        <>
          <ScheduleCalendar
            selectedDay={selectedDay}
            onSelectDay={(day) => {
              setSelectedDay(day);
              if (viewMode === 'weekly') setViewMode('daily');
            }}
            slots={slots}
            jobs={jobs}
          />

          {viewMode === 'daily' ? (
            <div className="sw-split-2">
              <section style={{ display: 'grid', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
                  Công việc trong {selectedDayMeta.full} ({dayJobs.length})
                </h2>
                {dayJobs.length === 0 ? (
                  <EmptyState
                    title={`Không có ca làm việc vào ${selectedDayMeta.full}`}
                    description="Chọn ngày khác trên thanh lịch tuần hoặc chuyển sang chế độ Theo tuần."
                  />
                ) : (
                  dayJobs.map((job) => <ScheduleCard key={job.id} job={job} />)
                )}
              </section>

              <aside style={{ display: 'grid', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
                  Khung giờ làm việc ({selectedDayMeta.full})
                </h2>
                {daySlots.length === 0 ? (
                  <EmptyState
                    title="Chưa cấu hình khung giờ"
                    description={`Không có khung giờ trực cố định cho ${selectedDayMeta.full}.`}
                  />
                ) : (
                  daySlots.map((slot) => <ScheduleCard key={slot.id} slot={slot} />)
                )}
              </aside>
            </div>
          ) : (
            <div className="sw-split-2">
              <section style={{ display: 'grid', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
                  Khung giờ trực theo tuần ({slots.length})
                </h2>
                {slots.length === 0 ? (
                  <EmptyState
                    title="Chưa có khung giờ làm việc"
                    description="Liên hệ quản trị viên để cập nhật lịch trực cố định của bạn."
                  />
                ) : (
                  slots.map((slot) => <ScheduleCard key={slot.id} slot={slot} />)
                )}
              </section>

              <aside style={{ display: 'grid', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
                  Ca dịch vụ sắp tới ({upcomingJobs.length})
                </h2>
                {upcomingJobs.length === 0 ? (
                  <EmptyState
                    title="Chưa có ca sắp tới"
                    description="Khi có phân công mới, ca làm việc sẽ xuất hiện ngay tại đây."
                  />
                ) : (
                  upcomingJobs.slice(0, 6).map((job) => <ScheduleCard key={job.id} job={job} />)
                )}
              </aside>
            </div>
          )}
        </>
      )}
    </StaffShell>
  );
}
