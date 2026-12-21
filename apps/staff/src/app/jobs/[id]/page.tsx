'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { StaffAssignmentDto } from '@cleanhome/contracts';
import { StatusBadge, translateStatusLabel } from '@cleanhome/ui';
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

  async function handleStatusChange(nextStatus: 'IN_PROGRESS' | 'COMPLETED') {
    if (!job || updatingStatus) return;
    setUpdatingStatus(true);
    setError(null);
    setActionMessage(null);
    try {
      const updated = await staffService.updateJobStatus(job.id, nextStatus);
      setJob(updated);
      setActionMessage(
        `Đã cập nhật trạng thái sang ${translateStatusLabel(updated.scheduleStatus)}.`,
      );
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
      setActionMessage('Đã thêm ghi chú công việc.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm ghi chú.');
    } finally {
      setAddingNote(false);
    }
  }

  return (
    <StaffShell>
      <div style={{ marginBottom: '12px' }}>
        <Link href="/jobs" className="ch-btn ch-btn-secondary">
          Quay lại danh sách
        </Link>
      </div>

      {error && <div className="ch-alert-error">{error}</div>}
      {actionMessage && <div className="ch-alert-success">{actionMessage}</div>}

      {loading ? (
        <div className="ch-staff-loading">Đang tải chi tiết công việc...</div>
      ) : !job ? null : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <section className="ch-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h1 style={{ margin: 0, fontSize: '18px' }}>{job.serviceOrderCode}</h1>
              <StatusBadge status={job.scheduleStatus} />
            </div>
            <p className="ch-muted" style={{ marginTop: '8px' }}>
              Bắt đầu: {new Date(job.scheduledStartAt).toLocaleString('vi-VN')}
            </p>
            <p className="ch-muted" style={{ marginTop: '4px' }}>
              Kết thúc: {new Date(job.scheduledEndAt).toLocaleString('vi-VN')}
            </p>

            <div style={{ display: 'flex', gap: '10px', marginTop: '14px', flexWrap: 'wrap' }}>
              {(job.scheduleStatus === 'ASSIGNED' || job.scheduleStatus === 'ACCEPTED') && (
                <button
                  type="button"
                  className="ch-btn ch-btn-primary"
                  aria-label="Bắt đầu thực hiện (IN_PROGRESS)"
                  disabled={updatingStatus}
                  onClick={() => void handleStatusChange('IN_PROGRESS')}
                >
                  {updatingStatus ? 'Đang cập nhật...' : 'Bắt đầu thực hiện'}
                </button>
              )}

              {job.scheduleStatus === 'IN_PROGRESS' && (
                <button
                  type="button"
                  className="ch-btn ch-btn-primary"
                  aria-label="Hoàn thành công việc (COMPLETED)"
                  disabled={updatingStatus}
                  onClick={() => void handleStatusChange('COMPLETED')}
                >
                  {updatingStatus ? 'Đang cập nhật...' : 'Hoàn thành công việc'}
                </button>
              )}
            </div>
          </section>

          <section className="ch-card">
            <h2 style={{ margin: '0 0 10px', fontSize: '16px' }}>Ghi chú thực hiện</h2>
            <form onSubmit={(e) => void handleAddNote(e)} style={{ display: 'grid', gap: '8px' }}>
              <textarea
                className="ch-textarea"
                rows={3}
                placeholder="Nhập ghi chú quá trình thực hiện công việc..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                required
              />
              <button
                type="submit"
                className="ch-btn ch-btn-primary"
                disabled={addingNote || !noteText.trim()}
              >
                {addingNote ? 'Đang lưu...' : 'Thêm ghi chú'}
              </button>
            </form>

            <div
              style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}
            >
              {!job.notes || job.notes.length === 0 ? (
                <p className="ch-muted">Chưa có ghi chú nào.</p>
              ) : (
                job.notes.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: '10px',
                      borderRadius: '8px',
                      background: '#f8fafc',
                      border: '1px solid var(--ch-border)',
                    }}
                  >
                    <div style={{ fontSize: '14px' }}>{n.note}</div>
                    <div className="ch-muted" style={{ marginTop: '4px' }}>
                      {new Date(n.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </StaffShell>
  );
}
