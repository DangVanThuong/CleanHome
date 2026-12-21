'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PaymentDto } from '@cleanhome/contracts';
import { AdminShell } from '@/components/admin-shell';
import { adminService } from '@/services/admin.service';

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.listPayments(1, 30);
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
    }
  }

  return (
    <AdminShell>
      <h1 style={{ margin: '0 0 12px', fontSize: '20px' }}>Quản lý Thanh toán</h1>
      {error && <div className="ch-alert-error">{error}</div>}
      {message && <div className="ch-alert-success">{message}</div>}

      {loading ? (
        <div className="ch-admin-loading">Đang tải giao dịch...</div>
      ) : (
        <div className="ch-card ch-table-wrap">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Mã GD</th>
                <th>Đơn hàng</th>
                <th>Phương thức</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.paymentCode}</strong>
                  </td>
                  <td>
                    {p.orderCode} ({p.orderType})
                  </td>
                  <td>{p.methodCode}</td>
                  <td>{Number(p.amount).toLocaleString('vi-VN')} đ</td>
                  <td>
                    <span className="ch-badge">{p.status}</span>
                  </td>
                  <td>
                    {p.status === 'PENDING' &&
                      (p.methodCode === 'CASH' || p.methodCode === 'BANK_TRANSFER') && (
                        <button
                          type="button"
                          className="ch-btn ch-btn-primary"
                          onClick={() => void handleConfirm(p)}
                        >
                          Xác nhận thu tiền
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
