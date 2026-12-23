'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { StaffAssignmentDto } from '@cleanhome/contracts';
import { ChConfirmDialog, ChModal, StatusBadge, translateStatusLabel } from '@cleanhome/ui';
import { StaffShell } from '@/components/staff-shell';
import { staffService } from '@/services/staff.service';

export default function StaffJobDetailPage() {
  const params = useParams<{ id: string }>();
  const jobId = Number(params.id);

  const [job, setJob] = useState<StaffAssignmentDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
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
    setError(null);
    setActionMessage(null);
    try {
      const updated = await staffService.updateJobStatus(job.id, pendingStatus);
      setJob(updated);
      setActionMessage(
        `Đã cập nhật trạng thái sang ${translateStatusLabel(updated.scheduleStatus)}.`,
      );
      setPendingStatus(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái công việc.');
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!job || addingNote || !noteText.trim()) return;
    setAddingNote(true);
    setError(null);
    setActionMessage(null);
    try {
      const createdNote = await staffService.addJobNote(job.id, noteText.trim());
      setJob((prev) => (prev ? { ...prev, notes: [...(prev.notes ?? []), createdNote] } : prev));
      setNoteText('');
      setNoteModalOpen(false);
      setActionMessage('Đã thêm ghi chú công việc.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm ghi chú.');
    } finally {
      setAddingNote(false);
    }
  }

  return (
    <StaffShell>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '14px',
        }}
      >
        <Link href="/jobs" className="ch-btn ch-btn-secondary">
          ← Quay lại danh sách
        </Link>
        {job ? (
          <button
            type="button"
            className="ch-btn ch-btn-secondary"
            onClick={() => setNoteModalOpen(true)}
          >
            + Thêm ghi chú hiện trường
          </button>
        ) : null}
      </div>

      {error && <div className="ch-alert-error">{error}</div>}
      {actionMessage && <div className="ch-alert-success">{actionMessage}</div>}

      {loading ? (
        <div className="ch-staff-loading">Đang tải chi tiết công việc...</div>
      ) : !job ? null : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <section className="ch-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <span className="ch-muted" style={{ fontSize: '12px', fontWeight: 700 }}>
                  MÃ CÔNG VIỆC DỊCH VỤ
                </span>
                <h1 className="ch-mono" style={{ margin: '2px 0 0', fontSize: '20px' }}>
                  {job.serviceOrderCode}
                </h1>
              </div>
              <StatusBadge status={job.scheduleStatus} />
            </div>

            <div className="ch-grid-2" style={{ marginTop: '14px' }}>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--ch-ivory)',
                  border: '1px solid var(--ch-line)',
                }}
              >
                <div className="ch-muted" style={{ fontSize: '12px' }}>
                  Bắt đầu dự kiến
                </div>
                <strong style={{ display: 'block', marginTop: '4px' }}>
                  {new Date(job.scheduledStartAt).toLocaleString('vi-VN')}
                </strong>
              </div>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'var(--ch-ivory)',
                  border: '1px solid var(--ch-line)',
                }}
              >
                <div className="ch-muted" style={{ fontSize: '12px' }}>
                  Kết thúc dự kiến
                </div>
                <strong style={{ display: 'block', marginTop: '4px' }}>
                  {new Date(job.scheduledEndAt).toLocaleString('vi-VN')}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
              {(job.scheduleStatus === 'ASSIGNED' || job.scheduleStatus === 'ACCEPTED') && (
                <button
                  type="button"
                  className="ch-btn ch-btn-primary"
                  aria-label="Bắt đầu thực hiện (IN_PROGRESS)"
                  disabled={updatingStatus}
                  onClick={() => setPendingStatus('IN_PROGRESS')}
                >
                  Bắt đầu thực hiện
                </button>
              )}

              {job.scheduleStatus === 'IN_PROGRESS' && (
                <button
                  type="button"
                  className="ch-btn ch-btn-primary"
                  aria-label="Hoàn thành công việc (COMPLETED)"
                  disabled={updatingStatus}
                  onClick={() => setPendingStatus('COMPLETED')}
                >
                  Hoàn thành công việc
                </button>
              )}
            </div>
          </section>

          <section className="ch-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '12px',
              }}
            >
              <h2 style={{ margin: 0, fontSize: '16px' }}>Ghi chú thực hiện</h2>
              <button
                type="button"
                className="ch-btn ch-btn-primary"
                onClick={() => setNoteModalOpen(true)}
              >
                + Ghi chú mới
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {!job.notes || job.notes.length === 0 ? (
                <p className="ch-muted" style={{ margin: 0 }}>
                  Chưa có ghi chú nào cho ca làm này.
                </p>
              ) : (
                job.notes.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      background: 'var(--ch-ivory)',
                      border: '1px solid var(--ch-line)',
                    }}
                  >
                    <div style={{ fontSize: '14px' }}>{n.note}</div>
                    <div className="ch-muted" style={{ marginTop: '4px', fontSize: '12px' }}>
                      {new Date(n.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      <ChConfirmDialog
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
            ? 'Trạng thái công việc sẽ chuyển sang Đang thực hiện (IN_PROGRESS) và đồng bộ ngay về hệ thống quản trị và khách hàng.'
            : 'Vui lòng đảm bảo đã hoàn tất checklist vệ sinh và nghiệm thu với khách hàng trước khi chuyển sang Hoàn thành (COMPLETED).'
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
        <form onSubmit={(e) => void handleAddNote(e)} style={{ display: 'grid', gap: '12px' }}>
          <div>
            <label
              htmlFor="staff-job-note-input"
              style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}
            >
              Nội dung ghi chú *
            </label>
            <textarea
              id="staff-job-note-input"
              className="ch-textarea"
              rows={4}
              placeholder="Nhập ghi chú quá trình thực hiện công việc..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button
              type="button"
              className="ch-btn ch-btn-secondary"
              onClick={() => setNoteModalOpen(false)}
              disabled={addingNote}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="ch-btn ch-btn-primary"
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
