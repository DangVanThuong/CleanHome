'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { PaymentDto, ProductOrderDto } from '@cleanhome/contracts';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { ErrorState, Loading, PageContainer, SectionHeading } from '@/components/ui';
import { orderService } from '@/services/order.service';
import { paymentService } from '@/services/payment.service';

function formatVnd(amount: number | string): string {
  const num = typeof amount === 'string' ? Number(amount) : amount;
  return `${(Number.isFinite(num) ? num : 0).toLocaleString('vi-VN')} đ`;
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Có lỗi xảy ra. Vui lòng thử lại.';
}

function getPaymentStatusLabel(status?: string): string {
  switch (status) {
    case 'SUCCESS':
    case 'PAID':
      return 'Thanh toán thành công';
    case 'FAILED':
      return 'Thanh toán thất bại';
    case 'CANCELLED':
      return 'Đã hủy thanh toán';
    case 'EXPIRED':
      return 'Thanh toán đã hết hạn';
    case 'PENDING':
    case 'PROCESSING':
      return 'Đang chờ thanh toán';
    default:
      return 'Chưa xác định';
  }
}

function PaymentResultContent() {
  const searchParams = useSearchParams();
  const orderIdParam = searchParams.get('orderId');
  const paymentIdParam = searchParams.get('paymentId');
  const vnpTxnRef = searchParams.get('vnp_TxnRef');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<ProductOrderDto | null>(null);
  const [payment, setPayment] = useState<PaymentDto | null>(null);
  const [vnpayMessage, setVnpayMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadResult() {
      setLoading(true);
      setError(null);

      try {
        if (vnpTxnRef && typeof window !== 'undefined' && window.location.search) {
          const verification = await paymentService.verifyVnpayReturn(window.location.search);
          if (!active) return;
          setVnpayMessage(verification.Message);
        }

        const parsedOrderId = orderIdParam ? Number(orderIdParam) : NaN;
        const parsedPaymentId = paymentIdParam ? Number(paymentIdParam) : NaN;

        if (Number.isInteger(parsedPaymentId) && parsedPaymentId > 0) {
          const p = await paymentService.getPaymentById(parsedPaymentId);
          if (!active) return;
          setPayment(p);
          if (p.orderType === 'PRODUCT_ORDER') {
            const o = await orderService.getMyProductOrder(p.orderId);
            if (!active) return;
            setOrder(o);
          }
        } else if (Number.isInteger(parsedOrderId) && parsedOrderId > 0) {
          const [o, p] = await Promise.all([
            orderService.getMyProductOrder(parsedOrderId),
            paymentService.getPaymentByOrderId(parsedOrderId).catch(() => null),
          ]);
          if (!active) return;
          setOrder(o);
          setPayment(p);
        }
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadResult();
    return () => {
      active = false;
    };
  }, [orderIdParam, paymentIdParam, vnpTxnRef]);

  if (loading) {
    return (
      <PageContainer>
        <Loading label="Đang xác minh kết quả thanh toán..." />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer>
        <ErrorState message={error} />
      </PageContainer>
    );
  }

  const resolvedStatus = payment?.status ?? order?.paymentStatus;
  const resolvedOrderCode = payment?.orderCode ?? order?.orderCode ?? vnpTxnRef ?? 'N/A';
  const resolvedAmount = payment?.amount ?? order?.totalAmount;

  return (
    <PageContainer>
      <SectionHeading
        title="Kết quả thanh toán"
        subtitle="Thông tin trạng thái được xác minh trực tiếp từ hệ thống Backend"
      />

      <div className="ch-card" style={{ maxWidth: '680px', margin: '0 auto' }}>
        <div className="ch-result-status">
          <h2>{getPaymentStatusLabel(resolvedStatus)}</h2>
          {vnpayMessage && <p className="ch-muted-note">{vnpayMessage}</p>}
        </div>

        <div className="ch-summary-list">
          <div className="ch-summary-row">
            <span>Mã đơn hàng</span>
            <strong>{resolvedOrderCode}</strong>
          </div>
          {payment && (
            <div className="ch-summary-row">
              <span>Phương thức thanh toán</span>
              <strong>{payment.methodCode}</strong>
            </div>
          )}
          {resolvedAmount && (
            <div className="ch-summary-row">
              <span>Số tiền</span>
              <strong>{formatVnd(resolvedAmount)}</strong>
            </div>
          )}
          {order && (
            <div className="ch-summary-row">
              <span>Trạng thái đơn hàng</span>
              <strong>{order.orderStatus}</strong>
            </div>
          )}
          <div className="ch-summary-row">
            <span>Trạng thái thanh toán</span>
            <strong>{resolvedStatus ?? 'UNKNOWN'}</strong>
          </div>
        </div>

        {payment?.methodCode === 'BANK_TRANSFER' &&
          payment.status === 'PENDING' &&
          payment.bankTransfer && (
            <div className="ch-bank-box">
              <h3>Thông tin chuyển khoản ngân hàng</h3>
              <p>Ngân hàng: {payment.bankTransfer.bankName}</p>
              <p>Số tài khoản: {payment.bankTransfer.accountNumber}</p>
              <p>Chủ tài khoản: {payment.bankTransfer.accountName}</p>
              <p>Số tiền: {formatVnd(payment.bankTransfer.amount)}</p>
              <p>Nội dung chuyển khoản: {payment.bankTransfer.content}</p>
              <p>Mã tham chiếu: {payment.bankTransfer.reference}</p>
            </div>
          )}

        <div style={{ display: 'flex', gap: '12px', marginTop: '20px', flexWrap: 'wrap' }}>
          <Link href="/products" className="ch-btn ch-btn-primary">
            Tiếp tục mua sắm
          </Link>
          <Link
            href={
              payment?.orderType === 'SERVICE_ORDER'
                ? '/orders/services'
                : order?.id
                  ? `/orders/products/${order.id}`
                  : '/orders/products'
            }
            className="ch-btn ch-btn-secondary"
          >
            Xem đơn hàng
          </Link>
        </div>
      </div>
    </PageContainer>
  );
}

export default function PaymentResultPage() {
  return (
    <ProtectedRoute>
      <Suspense
        fallback={
          <PageContainer>
            <Loading label="Đang tải..." />
          </PageContainer>
        }
      >
        <PaymentResultContent />
      </Suspense>
    </ProtectedRoute>
  );
}
