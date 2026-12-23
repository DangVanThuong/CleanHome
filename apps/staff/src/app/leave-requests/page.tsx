'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { StaffLeaveRequestDto } from '@cleanhome/contracts';
import { ChModal } from '@cleanhome/ui';
import { StaffShell } from '@/components/staff-shell';
import { LeaveRequestCard } from '@/components/leave/leave-request-card';
import {
  EmptyState,
  ErrorState,
  FormField,
  LoadingState,
  PageHeader,
  StatCard,
  Toast,
} from '@/components/ui/staff-primitives';
import { staffService } from '@/services/staff.service';

export default function StaffLeaveRequestsPage() {
  const [requests, setRequests] = useState<StaffLeaveRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await staffService.listMyLeaveRequests();
      setRequests(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách đơn xin nghỉ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const stats = useMemo(() => {
    return {
      total: requests.length,
      pending: requests.filter((r) => r.status === 'PENDING').length,
      approved: requests.filter((r) => r.status === 'APPROVED').length,
      rejected: requests.filter((r) => r.status === 'REJECTED').length,
    };
  }, [requests]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setToast(null);

    if (!startDate || !endDate || !reason.trim()) {
      setFormError('Vui lòng nhập đầy đủ ngày bắt đầu, ngày kết thúc và lý do nghỉ phép.');
      return;
    }

    if (endDate < startDate) {
      setFormError('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.');
      return;
    }

    if (reason.trim().length < 5) {
      setFormError('Vui lòng nhập lý do rõ ràng (tối thiểu 5 ký tự).');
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
      setToast({ type: 'success', message: 'Đã gửi đơn xin nghỉ phép thành công.' });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo đơn xin nghỉ phép.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <StaffShell>
      <PageHeader
        eyebrow="Quản lý nghỉ phép"
        title="Đơn xin nghỉ"
        subtitle="Gửi yêu cầu nghỉ phép và theo dõi trạng thái phê duyệt từ quản trị viên."
        action={
          <button
            type="button"
            className="sw-btn sw-btn-primary"
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
          >
            + Tạo đơn xin nghỉ
          </button>
        }
      />

      {toast ? (
        <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />
      ) : null}

      {loading ? (
        <LoadingState label="Đang tải danh sách đơn xin nghỉ..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadRequests()} />
      ) : (
        <>
          <div className="sw-stat-grid">
            <StatCard label="Tổng số đơn" value={stats.total} />
            <StatCard label="Chờ duyệt" value={stats.pending} tone="warning" />
            <StatCard label="Đã duyệt" value={stats.approved} tone="success" />
            <StatCard label="Từ chối" value={stats.rejected} tone="danger" />
          </div>

          {requests.length === 0 ? (
            <EmptyState
              title="Chưa có đơn xin nghỉ nào"
              description="Khi cần xin nghỉ phép, hãy tạo đơn mới để quản trị viên sắp xếp lại lịch phân công."
              action={
                <button
                  type="button"
                  className="sw-btn sw-btn-primary sw-btn-sm"
                  onClick={() => {
                    setFormError(null);
                    setModalOpen(true);
                  }}
                >
                  + Tạo đơn xin nghỉ đầu tiên
                </button>
              }
            />
          ) : (
            <div style={{ display: 'grid', gap: '12px' }}>
              {requests.map((req) => (
                <LeaveRequestCard key={req.id} request={req} />
              ))}
            </div>
          )}
        </>
      )}

      <ChModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        badge="Đơn xin nghỉ phép"
        title="Tạo đơn xin nghỉ mới"
        subtitle="Yêu cầu sẽ được gửi ở trạng thái Chờ duyệt đến quản trị viên."
        size="md"
      >
        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: '14px' }}>
          {formError ? <Toast type="error" message={formError} /> : null}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '12px',
            }}
          >
            <FormField id="leave-start" label="Ngày bắt đầu" required>
              <input
                id="leave-start"
                type="date"
                className="sw-input"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate && e.target.value > endDate) {
                    setEndDate(e.target.value);
                  }
                }}
                required
              />
            </FormField>

            <FormField id="leave-end" label="Ngày kết thúc" required>
              <input
                id="leave-end"
                type="date"
                className="sw-input"
                min={startDate || undefined}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </FormField>
          </div>

          <FormField
            id="leave-reason"
            label="Lý do nghỉ phép"
            hint="Ghi rõ lý do để quản trị viên thuận tiện phê duyệt."
            required
          >
            <textarea
              id="leave-reason"
              className="sw-textarea"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: Nghỉ phép việc gia đình..."
              required
            />
          </FormField>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
            <button
              type="button"
              className="sw-btn sw-btn-secondary"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Hủy bỏ
            </button>
            <button type="submit" className="sw-btn sw-btn-primary" disabled={submitting}>
              {submitting ? 'Đang gửi...' : 'Gửi đơn xin nghỉ'}
            </button>
          </div>
        </form>
      </ChModal>
    </StaffShell>
  );
}
