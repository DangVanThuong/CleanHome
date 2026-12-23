'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { StaffLeaveRequestDto } from '@cleanhome/contracts';
import { ChModal, StatusBadge, UiEmptyState } from '@cleanhome/ui';
import { StaffShell } from '@/components/staff-shell';
import { staffService } from '@/services/staff.service';

export default function StaffLeaveRequestsPage() {
  const [requests, setRequests] = useState<StaffLeaveRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await staffService.listMyLeaveRequests();
      setRequests(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách yêu cầu nghỉ phép.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccess(null);

    if (!startDate || !endDate || !reason.trim()) {
      setError('Vui lòng nhập đầy đủ ngày bắt đầu, ngày kết thúc và lý do.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await staffService.createLeaveRequest({
        startDate,
        endDate,
        reason: reason.trim(),
      });
      setRequests((prev) => [created, ...prev]);
      setStartDate('');
      setEndDate('');
      setReason('');
      setModalOpen(false);
      setSuccess('Đã gửi yêu cầu nghỉ phép thành công.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo yêu cầu nghỉ phép.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <StaffShell>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '16px',
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: '20px' }}>Yêu cầu nghỉ phép</h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Gửi đơn xin nghỉ phép và theo dõi trạng thái phê duyệt từ quản trị viên.
          </p>
        </div>
        <button
          type="button"
          className="ch-btn ch-btn-primary"
          onClick={() => {
            setError(null);
            setModalOpen(true);
          }}
        >
          + Tạo yêu cầu nghỉ phép
        </button>
      </div>

      {error && <div className="ch-alert-error">{error}</div>}
      {success && <div className="ch-alert-success">{success}</div>}

      {loading ? (
        <div className="ch-staff-loading">Đang tải danh sách yêu cầu...</div>
      ) : requests.length === 0 ? (
        <UiEmptyState
          title="Chưa có yêu cầu nghỉ phép nào"
          description="Nhấn nút Tạo yêu cầu nghỉ phép để gửi lịch nghỉ dự kiến cho quản trị viên."
          action={
            <button
              type="button"
              className="ch-btn ch-btn-primary"
              onClick={() => setModalOpen(true)}
            >
              + Tạo yêu cầu mới
            </button>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {requests.map((req) => (
            <div key={req.id} className="ch-card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <strong>
                  {new Date(req.startAt).toLocaleDateString('vi-VN')} →{' '}
                  {new Date(req.endAt).toLocaleDateString('vi-VN')}
                </strong>
                <StatusBadge status={req.status} />
              </div>
              <p className="ch-muted" style={{ margin: '8px 0 0' }}>
                Lý do: {req.reason}
              </p>
            </div>
          ))}
        </div>
      )}

      <ChModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        badge="Đơn xin nghỉ phép"
        title="Tạo yêu cầu nghỉ phép mới"
        subtitle="Yêu cầu sẽ được gửi ở trạng thái Chờ duyệt đến quản trị viên."
        size="md"
      >
        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: '12px' }}>
          <div className="ch-grid-2">
            <div>
              <label
                htmlFor="leave-start"
                style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '5px' }}
              >
                Ngày bắt đầu *
              </label>
              <input
                id="leave-start"
                type="date"
                className="ch-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label
                htmlFor="leave-end"
                style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '5px' }}
              >
                Ngày kết thúc *
              </label>
              <input
                id="leave-end"
                type="date"
                className="ch-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="leave-reason"
              style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '5px' }}
            >
              Lý do nghỉ phép *
            </label>
            <textarea
              id="leave-reason"
              className="ch-textarea"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Nhập lý do xin nghỉ..."
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
            <button
              type="button"
              className="ch-btn ch-btn-secondary"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Hủy bỏ
            </button>
            <button type="submit" className="ch-btn ch-btn-primary" disabled={submitting}>
              {submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}
            </button>
          </div>
        </form>
      </ChModal>
    </StaffShell>
  );
}
