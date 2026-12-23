'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { StaffAssignmentDto } from '@cleanhome/contracts';
import { ChModal, translateStatusLabel } from '@cleanhome/ui';
import { StaffShell } from '@/components/staff-shell';
import { JobTimeline } from '@/components/jobs/job-timeline';
import {
  ConfirmDialog,
  ErrorState,
  FormField,
  JobStatusBadge,
  LoadingState,
  PageHeader,
  Toast,
  computeDurationMinutes,
  formatDateTimeVi,
  formatDateVi,
  formatTimeVi,
} from '@/components/ui/staff-primitives';
import { staffService } from '@/services/staff.service';

export default function StaffJobDetailPage() {
  const params = useParams<{ id: string }>();
  const jobId = Number(params.id);

  const [job, setJob] = useState<StaffAssignmentDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [pendingStatus, setPendingStatus] = useState<'IN_PROGRESS' | 'COMPLETED' | null>(null);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);

  const loadJob = useCallback(async () => {
    if (!Number.isInteger(jobId) || jobId <= 0) {
      setError('Mã công việc không hợp lệ.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await staffService.getMyJobDetail(jobId);
      setJob(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải chi tiết công việc.');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void loadJob();
  }, [loadJob]);

  async function confirmStatusChange() {
    if (!job || !pendingStatus || updatingStatus) return;
    setUpdatingStatus(true);
    setToast(null);
    try {
      const updated = await staffService.updateJobStatus(job.id, pendingStatus);
      setJob(updated);
      setToast({
        type: 'success',
        message: `Đã cập nhật trạng thái sang ${translateStatusLabel(updated.scheduleStatus)}.`,
      });
      setPendingStatus(null);
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Không thể cập nhật trạng thái công việc.',
      });
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!job || addingNote || !noteText.trim()) return;
    setAddingNote(true);
    setToast(null);
    try {
      const createdNote = await staffService.addJobNote(job.id, noteText.trim());
      setJob((prev) => (prev ? { ...prev, notes: [...(prev.notes ?? []), createdNote] } : prev));
      setNoteText('');
      setNoteModalOpen(false);
      setToast({ type: 'success', message: 'Đã lưu ghi chú công việc thành công.' });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Không thể thêm ghi chú.',
      });
    } finally {
      setAddingNote(false);
    }
  }

  const duration = job ? computeDurationMinutes(job.scheduledStartAt, job.scheduledEndAt) : 0;
  const canStart = job?.scheduleStatus === 'ASSIGNED' || job?.scheduleStatus === 'ACCEPTED';
  const canComplete = job?.scheduleStatus === 'IN_PROGRESS';

  return (
    <StaffShell>
      <PageHeader
        eyebrow="Chi tiết ca làm việc"
        title={job ? job.serviceOrderCode : 'Chi tiết công việc'}
        subtitle={
          job
            ? `Đơn dịch vụ #${job.serviceOrderId} · Phân công ngày ${formatDateVi(job.createdAt)}`
            : 'Kiểm tra lịch hẹn, địa chỉ và cập nhật tiến độ thực hiện.'
        }
        action={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            {job ? <JobStatusBadge status={job.scheduleStatus} /> : null}
            <Link href="/jobs" className="sw-btn sw-btn-secondary sw-btn-sm">
              ← Danh sách công việc
            </Link>
          </div>
        }
      />

      {toast ? (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      ) : null}

      {loading ? (
        <LoadingState label="Đang tải thông tin chi tiết công việc..." />
      ) : error || !job ? (
        <ErrorState
          message={error ?? 'Không tìm thấy công việc.'}
          onRetry={() => void loadJob()}
        />
      ) : (
        <div className="sw-split-2">
          {/* Left Column: Schedule, Address, Timeline, Notes */}
          <div style={{ display: 'grid', gap: '16px' }}>
            <section className="sw-card" style={{ display: 'grid', gap: '16px' }}>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                Thông tin lịch hẹn &amp; địa chỉ
              </h2>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'var(--sw-bg)',
                    border: '1px solid var(--sw-border)',
                  }}
                >
                  <div style={{ fontSize: '12px', color: 'var(--sw-muted)', fontWeight: 600 }}>
                    Thời gian thực hiện
                  </div>
                  <strong className="sw-mono" style={{ display: 'block', marginTop: '4px', fontSize: '15px' }}>
                    {formatDateVi(job.scheduledStartAt)}
                  </strong>
                  <span className="sw-mono" style={{ fontSize: '13.5px', color: 'var(--sw-primary)', fontWeight: 700 }}>
                    {formatTimeVi(job.scheduledStartAt)} – {formatTimeVi(job.scheduledEndAt)}
                  </span>
                  {duration > 0 ? (
                    <div style={{ fontSize: '12px', color: 'var(--sw-muted)', marginTop: '2px' }}>
                      Thời lượng dự kiến: {duration} phút
                    </div>
                  ) : null}
                </div>

                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    background: 'var(--sw-bg)',
                    border: '1px solid var(--sw-border)',
                  }}
                >
                  <div style={{ fontSize: '12px', color: 'var(--sw-muted)', fontWeight: 600 }}>
                    Thông tin khách hàng &amp; địa chỉ
                  </div>
                  <strong style={{ display: 'block', marginTop: '4px', fontSize: '14.5px', lineHeight: 1.45 }}>
                    {job.customerAddressSummary || 'Chưa có tóm tắt địa chỉ'}
                  </strong>
                  <div style={{ fontSize: '12px', color: 'var(--sw-muted)', marginTop: '4px' }}>
                    Mã đơn hệ thống: <span className="sw-mono">#{job.serviceOrderId}</span>
                  </div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--sw-muted)', marginBottom: '8px' }}>
                  TIẾN TRÌNH TRẠNG THÁI
                </div>
                <JobTimeline job={job} />
              </div>
            </section>

            {/* Field Notes */}
            <section className="sw-card" style={{ display: 'grid', gap: '14px' }}>
              <div className="sw-job-head">
                <div>
                  <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                    Ghi chú hiện trường ({job.notes?.length ?? 0})
                  </h2>
                  <p style={{ margin: '2px 0 0', fontSize: '13px', color: 'var(--sw-muted)' }}>
                    Lưu lại tình trạng thực tế hoặc các lưu ý quan trọng trong ca làm việc.
                  </p>
                </div>
                <button
                  type="button"
                  className="sw-btn sw-btn-secondary sw-btn-sm"
                  onClick={() => setNoteModalOpen(true)}
                >
                  + Thêm ghi chú
                </button>
              </div>

              {!job.notes || job.notes.length === 0 ? (
                <div
                  style={{
                    padding: '18px',
                    borderRadius: '12px',
                    background: 'var(--sw-bg)',
                    border: '1px dashed var(--sw-border-strong)',
                    color: 'var(--sw-muted)',
                    fontSize: '13.5px',
                  }}
                >
                  Chưa có ghi chú nào cho ca làm việc này.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '10px' }}>
                  {job.notes.map((n) => (
                    <div
                      key={n.id}
                      style={{
                        padding: '14px',
                        borderRadius: '12px',
                        background: 'var(--sw-bg)',
                        border: '1px solid var(--sw-border)',
                      }}
                    >
                      <div style={{ fontSize: '14px', color: 'var(--sw-ink)', lineHeight: 1.55 }}>
                        {n.note}
                      </div>
                      <div style={{ marginTop: '6px', fontSize: '12px', color: 'var(--sw-muted)' }}>
                        Ghi nhận lúc {formatDateTimeVi(n.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Sticky Action Panel */}
          <aside className="sw-card sw-sticky-panel" style={{ display: 'grid', gap: '16px' }}>
            <div>
              <span className="sw-page-eyebrow">Thao tác ca làm việc</span>
              <h2 style={{ margin: '2px 0 0', fontSize: '17px', fontWeight: 800 }}>
                Trạng thái hiện tại
              </h2>
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                background: 'var(--sw-bg)',
                border: '1px solid var(--sw-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <span style={{ fontSize: '13px', color: 'var(--sw-muted)' }}>Trạng thái</span>
              <JobStatusBadge status={job.scheduleStatus} />
            </div>

            <div style={{ display: 'grid', gap: '10px' }}>
              {canStart ? (
                <button
                  type="button"
                  className="sw-btn sw-btn-primary sw-btn-block"
                  aria-label="Bắt đầu thực hiện (IN_PROGRESS)"
                  disabled={updatingStatus}
                  onClick={() => setPendingStatus('IN_PROGRESS')}
                >
                  Bắt đầu thực hiện
                </button>
              ) : null}

              {canComplete ? (
                <button
                  type="button"
                  className="sw-btn sw-btn-success sw-btn-block"
                  aria-label="Hoàn thành công việc (COMPLETED)"
                  disabled={updatingStatus}
                  onClick={() => setPendingStatus('COMPLETED')}
                >
                  Hoàn thành công việc
                </button>
              ) : null}

              {!canStart && !canComplete ? (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background:
                      job.scheduleStatus === 'COMPLETED'
                        ? 'var(--sw-success-bg)'
                        : 'var(--sw-surface-subtle)',
                    color:
                      job.scheduleStatus === 'COMPLETED' ? '#166534' : 'var(--sw-muted)',
                    fontSize: '13px',
                    fontWeight: 600,
                  }}
                >
                  {job.scheduleStatus === 'COMPLETED'
                    ? 'Ca làm việc này đã được hoàn thành.'
                    : 'Ca làm việc này không còn thao tác chuyển trạng thái.'}
                </div>
              ) : null}

              <button
                type="button"
                className="sw-btn sw-btn-secondary sw-btn-block"
                onClick={() => setNoteModalOpen(true)}
              >
                + Cập nhật ghi chú hiện trường
              </button>
            </div>

            <div
              style={{
                paddingTop: '12px',
                borderTop: '1px solid var(--sw-border)',
                fontSize: '12px',
                color: 'var(--sw-muted)',
                display: 'grid',
                gap: '4px',
              }}
            >
              <span>Tạo lúc: {formatDateTimeVi(job.createdAt)}</span>
              <span>Cập nhật cuối: {formatDateTimeVi(job.updatedAt)}</span>
            </div>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={pendingStatus !== null}
        onClose={() => setPendingStatus(null)}
        onConfirm={confirmStatusChange}
        loading={updatingStatus}
        badge="Cập nhật trạng thái ca"
        title={
          pendingStatus === 'IN_PROGRESS'
            ? `Bắt đầu thực hiện ca ${job?.serviceOrderCode ?? ''}?`
            : `Xác nhận hoàn thành ca ${job?.serviceOrderCode ?? ''}?`
        }
        description={
          pendingStatus === 'IN_PROGRESS'
            ? 'Trạng thái công việc sẽ chuyển sang Đang thực hiện (IN_PROGRESS) và đồng bộ ngay về hệ thống.'
            : 'Vui lòng đảm bảo đã hoàn tất đầy đủ hạng mục vệ sinh trước khi chuyển sang Hoàn thành (COMPLETED).'
        }
        confirmLabel={
          pendingStatus === 'IN_PROGRESS' ? 'Xác nhận bắt đầu' : 'Xác nhận hoàn thành'
        }
      />

      <ChModal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        badge="Ghi chú hiện trường"
        title={`Thêm ghi chú cho ${job?.serviceOrderCode ?? ''}`}
        subtitle="Ghi nhận tình trạng thực tế hoặc yêu cầu phát sinh tại địa chỉ khách hàng."
        size="md"
      >
        <form onSubmit={(e) => void handleAddNote(e)} style={{ display: 'grid', gap: '14px' }}>
          <FormField id="staff-job-note-input" label="Nội dung ghi chú" required>
            <textarea
              id="staff-job-note-input"
              className="sw-textarea"
              rows={4}
              placeholder="Nhập ghi chú quá trình thực hiện công việc..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              required
            />
          </FormField>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button
              type="button"
              className="sw-btn sw-btn-secondary"
              onClick={() => setNoteModalOpen(false)}
              disabled={addingNote}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="sw-btn sw-btn-primary"
              disabled={addingNote || !noteText.trim()}
            >
              {addingNote ? 'Đang lưu...' : 'Lưu ghi chú'}
            </button>
          </div>
        </form>
      </ChModal>
    </StaffShell>
  );
}
