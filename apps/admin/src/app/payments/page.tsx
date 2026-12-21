'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PaymentDto } from '@cleanhome/contracts';
import { StatusBadge, translatePaymentMethod, UiLoader, UiSearchInput } from '@cleanhome/ui';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

const PAYMENT_FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ xử lý' },
  { value: 'PAID', label: 'Đã thanh toán' },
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

  async function handleConfirm(payment: PaymentDto) {
    if (processingId !== null) return;
    setProcessingId(payment.id);
    setError(null);
    setMessage(null);
    try {
      if (payment.methodCode === 'CASH') {
        await adminService.confirmCashPayment(payment.id);
      } else if (payment.methodCode === 'BANK_TRANSFER') {
        await adminService.confirmTransferPayment(payment.id);
      }
      setMessage(`Đã xác nhận thanh toán ${payment.paymentCode}.`);
      await loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác nhận thanh toán.');
    } finally {
      setProcessingId(null);
    }
  }

  async function handleRejectTransfer(payment: PaymentDto) {
    if (processingId !== null) return;
    const reason = window.prompt(
      `Nhập lý do từ chối chuyển khoản cho giao dịch ${payment.paymentCode}:`,
      'Chưa nhận được tiền chuyển khoản hợp lệ',
    );
    if (reason === null) return;
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError('Lý do từ chối phải có ít nhất 3 ký tự.');
      return;
    }

    setProcessingId(payment.id);
    setError(null);
    setMessage(null);
    try {
      await adminService.rejectTransferPayment(payment.id, trimmed);
      setMessage(`Đã từ chối giao dịch chuyển khoản ${payment.paymentCode}.`);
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
            Đối soát giao dịch tiền mặt, chuyển khoản ngân hàng và VNPay.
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
                const isBusy = processingId === p.id;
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
                            onClick={() => void handleConfirm(p)}
                          >
                            {isBusy ? 'Đang xử lý...' : 'Xác nhận thu tiền'}
                          </button>
                        )}
                        {canManageBankTransfer && (
                          <button
                            type="button"
                            className="ch-btn ch-btn-danger"
                            disabled={processingId !== null}
                            onClick={() => void handleRejectTransfer(p)}
                          >
                            Từ chối
                          </button>
                        )}
                        {!canConfirmCash && !canManageBankTransfer && (
                          <span className="ch-muted">—</span>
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
    </AdminShell>
  );
}
