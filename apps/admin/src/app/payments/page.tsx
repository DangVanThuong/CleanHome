'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { PaymentDto } from '@cleanhome/contracts';
import {
  ChConfirmDialog,
  ChModal,
  StatusBadge,
  translatePaymentMethod,
  UiLoader,
  UiSearchInput,
} from '@cleanhome/ui';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

const PAYMENT_FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ xử lý' },
  { value: 'SUCCESS', label: 'Đã thanh toán' },
  { value: 'FAILED', label: 'Thất bại' },
] as const;

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentDto[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [confirmPayment, setConfirmPayment] = useState<PaymentDto | null>(null);
  const [rejectPayment, setRejectPayment] = useState<PaymentDto | null>(null);
  const [rejectReason, setRejectReason] = useState('Chưa nhận được tiền chuyển khoản hợp lệ');

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.listPayments(1, 50);
      setPayments(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách thanh toán.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  async function executeConfirm() {
    if (!confirmPayment || processingId !== null) return;
    setProcessingId(confirmPayment.id);
    setError(null);
    setMessage(null);
    try {
      if (confirmPayment.methodCode === 'CASH') {
        await adminService.confirmCashPayment(confirmPayment.id);
      } else if (confirmPayment.methodCode === 'BANK_TRANSFER') {
        await adminService.confirmTransferPayment(confirmPayment.id);
      }
      setMessage(`Đã xác nhận thanh toán ${confirmPayment.paymentCode}.`);
      setConfirmPayment(null);
      await loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác nhận thanh toán.');
    } finally {
      setProcessingId(null);
    }
  }

  async function executeRejectTransfer(e: FormEvent) {
    e.preventDefault();
    if (!rejectPayment || processingId !== null) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      setError('Lý do từ chối phải có ít nhất 3 ký tự.');
      return;
    }

    setProcessingId(rejectPayment.id);
    setError(null);
    setMessage(null);
    try {
      await adminService.rejectTransferPayment(rejectPayment.id, trimmed);
      setMessage(`Đã từ chối giao dịch chuyển khoản ${rejectPayment.paymentCode}.`);
      setRejectPayment(null);
      await loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể từ chối giao dịch chuyển khoản.');
    } finally {
      setProcessingId(null);
    }
  }

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (q && !p.paymentCode.toLowerCase().includes(q) && !p.orderCode.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [payments, search, statusFilter]);

  const stats = useMemo(() => {
    const totalAmount = payments
      .filter((p) => p.status === 'SUCCESS')
      .reduce((acc, p) => acc + Number(p.amount || 0), 0);
    return {
      total: payments.length,
      paid: payments.filter((p) => p.status === 'SUCCESS').length,
      pending: payments.filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING').length,
      failed: payments.filter((p) => p.status === 'FAILED').length,
      totalAmount,
    };
  }, [payments]);

  return (
    <AdminShell>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: '20px' }}>Quản lý thanh toán</h1>
          <p className="ch-muted" style={{ margin: 0 }}>
            Đối soát giao dịch tiền mặt, chuyển khoản ngân hàng và theo dõi giao dịch VNPay.
          </p>
        </div>
        <div style={{ minWidth: '240px' }}>
          <UiSearchInput
            value={search}
            onChange={setSearch}
            onClear={() => setSearch('')}
            placeholder="Tìm mã giao dịch, mã đơn..."
            aria-label="Tìm giao dịch thanh toán"
          />
        </div>
      </div>

      <div className="ch-kpi-grid" style={{ marginBottom: '16px' }}>
        <div className="ch-card">
          <div className="ch-muted" style={{ fontSize: '12px' }}>Tổng giao dịch</div>
          <strong className="ch-num" style={{ fontSize: '22px' }}>{stats.total}</strong>
        </div>
        <div className="ch-card">
          <div className="ch-muted" style={{ fontSize: '12px' }}>Đã thanh toán</div>
          <strong className="ch-num" style={{ fontSize: '22px', color: 'var(--ch-forest)' }}>
            {stats.paid} ({stats.totalAmount.toLocaleString('vi-VN')} đ)
          </strong>
        </div>
        <div className="ch-card">
          <div className="ch-muted" style={{ fontSize: '12px' }}>Chờ xác nhận</div>
          <strong className="ch-num" style={{ fontSize: '22px', color: 'var(--ch-warn)' }}>
            {stats.pending}
          </strong>
        </div>
        <div className="ch-card">
          <div className="ch-muted" style={{ fontSize: '12px' }}>Thất bại / Từ chối</div>
          <strong className="ch-num" style={{ fontSize: '22px', color: 'var(--ch-danger)' }}>
            {stats.failed}
          </strong>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        {PAYMENT_FILTERS.map((tab) => (
          <button
            key={tab.label}
            type="button"
            className={`ch-btn ${statusFilter === tab.value ? 'ch-btn-primary' : 'ch-btn-secondary'}`}
            onClick={() => setStatusFilter(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <div className="ch-alert-error">{error}</div>}
      {message && <div className="ch-alert-success">{message}</div>}

      {loading ? (
        <div className="ch-admin-loading">
          <UiLoader label="Đang tải giao dịch..." />
        </div>
      ) : filteredPayments.length === 0 ? (
        <div className="ch-card">
          <p className="ch-muted" style={{ margin: 0 }}>
            Chưa có giao dịch thanh toán phù hợp.
          </p>
        </div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã giao dịch</th>
                <th>Đơn hàng</th>
                <th>Phương thức</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((p) => {
                const canConfirmCash = p.methodCode === 'CASH' && p.status === 'PENDING';
                const canManageBankTransfer =
                  p.methodCode === 'BANK_TRANSFER' &&
                  (p.status === 'PENDING' || p.status === 'PROCESSING');
                const orderTypeLabel = p.orderType === 'SERVICE_ORDER' ? 'Dịch vụ' : 'Sản phẩm';

                return (
                  <tr key={p.id}>
                    <td>
                      <strong className="ch-mono">{p.paymentCode}</strong>
                    </td>
                    <td>
                      <span className="ch-mono">{p.orderCode}</span>{' '}
                      <span className="ch-muted">({orderTypeLabel})</span>
                    </td>
                    <td>{translatePaymentMethod(p.methodCode)}</td>
                    <td className="ch-num">{Number(p.amount).toLocaleString('vi-VN')} đ</td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {(canConfirmCash || canManageBankTransfer) && (
                          <button
                            type="button"
                            className="ch-btn ch-btn-primary"
                            disabled={processingId !== null}
                            onClick={() => setConfirmPayment(p)}
                          >
                            Xác nhận thu tiền
                          </button>
                        )}
                        {canManageBankTransfer && (
                          <button
                            type="button"
                            className="ch-btn ch-btn-danger"
                            disabled={processingId !== null}
                            onClick={() => {
                              setRejectPayment(p);
                              setRejectReason('Chưa nhận được tiền chuyển khoản hợp lệ');
                            }}
                          >
                            Từ chối
                          </button>
                        )}
                        {!canConfirmCash && !canManageBankTransfer && (
                          <span className="ch-muted">
                            {p.methodCode === 'VNPAY' ? 'Đối soát qua IPN' : '—'}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ChConfirmDialog
        open={confirmPayment !== null}
        onClose={() => setConfirmPayment(null)}
        onConfirm={executeConfirm}
        loading={processingId !== null}
        badge="Xác nhận thanh toán"
        title={`Xác nhận đã thu ${Number(confirmPayment?.amount ?? 0).toLocaleString('vi-VN')} đ?`}
        description={`Giao dịch ${confirmPayment?.paymentCode ?? ''} (${translatePaymentMethod(confirmPayment?.methodCode ?? '')}) cho đơn ${confirmPayment?.orderCode ?? ''} sẽ được cập nhật sang trạng thái Đã thanh toán (PAID).`}
        confirmLabel="Xác nhận PAID"
      />

      <ChModal
        open={rejectPayment !== null}
        onClose={() => setRejectPayment(null)}
        badge="Từ chối chuyển khoản"
        title={`Từ chối giao dịch ${rejectPayment?.paymentCode ?? ''}`}
        subtitle={`Đơn ${rejectPayment?.orderCode ?? ''} · ${Number(rejectPayment?.amount ?? 0).toLocaleString('vi-VN')} đ`}
        size="sm"
      >
        <form onSubmit={(e) => void executeRejectTransfer(e)} style={{ display: 'grid', gap: '12px' }}>
          <div>
            <label
              htmlFor="reject-transfer-reason"
              style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}
            >
              Lý do từ chối *
            </label>
            <textarea
              id="reject-transfer-reason"
              className="ch-textarea"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button
              type="button"
              className="ch-btn ch-btn-secondary"
              onClick={() => setRejectPayment(null)}
              disabled={processingId !== null}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="ch-btn ch-btn-danger"
              disabled={processingId !== null}
            >
              {processingId !== null ? 'Đang xử lý...' : 'Xác nhận từ chối'}
            </button>
          </div>
        </form>
      </ChModal>
    </AdminShell>
  );
}
