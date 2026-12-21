'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { StaffLeaveRequestDto } from '@cleanhome/contracts';
import { StatusBadge } from '@cleanhome/ui';
import { StaffShell } from '@/components/staff-shell';
import { staffService } from '@/services/staff.service';

export default function StaffLeaveRequestsPage() {
  const [requests, setRequests] = useState<StaffLeaveRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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
      setSuccess('Đã gửi yêu cầu nghỉ phép thành công.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo yêu cầu nghỉ phép.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <StaffShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Yêu cầu nghỉ phép</h1>

      {error && <div className="ch-alert-error">{error}</div>}
      {success && <div className="ch-alert-success">{success}</div>}

      <section className="ch-card" style={{ marginBottom: '16px' }}>
        <h2 style={{ margin: '0 0 12px', fontSize: '16px' }}>Tạo yêu cầu mới</h2>
        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: '10px' }}>
          <div className="ch-grid-2">
            <div>
              <label style={{ display: 'block', fontSize: '13px', marginBottom: 4 }}>
                Ngày bắt đầu
              </label>
              <input
                type="date"
                className="ch-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '13px', marginBottom: 4 }}>
                Ngày kết thúc
              </label>
              <input
                type="date"
                className="ch-input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '13px', marginBottom: 4 }}>Lý do</label>
            <textarea
              className="ch-textarea"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Nhập lý do xin nghỉ..."
              required
            />
          </div>
          <button type="submit" className="ch-btn ch-btn-primary" disabled={submitting}>
            {submitting ? 'Đang gửi...' : 'Gửi yêu cầu nghỉ phép'}
          </button>
        </form>
      </section>

      {loading ? (
        <div className="ch-staff-loading">Đang tải danh sách yêu cầu...</div>
      ) : requests.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Bạn chưa có yêu cầu nghỉ phép nào.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {requests.map((req) => (
            <div key={req.id} className="ch-card">
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <strong>
                  {new Date(req.startAt).toLocaleDateString('vi-VN')} →{' '}
                  {new Date(req.endAt).toLocaleDateString('vi-VN')}
                </strong>
                <StatusBadge status={req.status} />
              </div>
              <p className="ch-muted" style={{ margin: '6px 0 0' }}>
                Lý do: {req.reason}
              </p>
            </div>
          ))}
        </div>
      )}
    </StaffShell>
  );
}
