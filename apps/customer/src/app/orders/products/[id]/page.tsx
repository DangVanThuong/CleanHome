'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { PaymentDto, ProductOrderDto } from '@cleanhome/contracts';
import { StatusBadge, translatePaymentMethod } from '@cleanhome/ui';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { ErrorState, Loading, PageContainer, PrimaryButton, SectionHeading } from '@/components/ui';
import { orderService } from '@/services/order.service';
import { paymentService } from '@/services/payment.service';

function formatVnd(amount: number | string): string {
  const num = typeof amount === 'string' ? Number(amount) : amount;
  return `${(Number.isFinite(num) ? num : 0).toLocaleString('vi-VN')} đ`;
}

function ProductOrderDetailContent() {
  const params = useParams<{ id: string }>();
  const orderId = Number(params.id);

  const [order, setOrder] = useState<ProductOrderDto | null>(null);
  const [payment, setPayment] = useState<PaymentDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!Number.isInteger(orderId) || orderId <= 0) {
      setError('Mã đơn hàng không hợp lệ.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [orderData, paymentData] = await Promise.all([
        orderService.getMyProductOrder(orderId),
        paymentService.getPaymentByOrderId(orderId).catch(() => null),
      ]);
      setOrder(orderData);
      setPayment(paymentData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải chi tiết đơn hàng.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function handleCancelOrder() {
    if (!order || cancelling) return;
    setCancelling(true);
    setError(null);
    try {
      const updated = await orderService.cancelMyProductOrder(
        order.id,
        'Khách hàng hủy đơn từ trang chi tiết',
      );
      setOrder(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể hủy đơn hàng.');
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <PageContainer className="ch-page-pad">
        <Loading label="Đang tải chi tiết đơn hàng..." />
      </PageContainer>
    );
  }

  if (error || !order) {
    return (
      <PageContainer className="ch-page-pad">
        <ErrorState
          message={error ?? 'Không tìm thấy đơn hàng.'}
          onRetry={() => void loadDetail()}
        />
      </PageContainer>
    );
  }

  const canCancel = order.orderStatus === 'PENDING' || order.orderStatus === 'CONFIRMED';

  return (
    <PageContainer className="ch-page-pad">
      <SectionHeading
        title={`Đơn hàng ${order.orderCode}`}
        subtitle={`Ngày đặt: ${new Date(order.createdAt).toLocaleString('vi-VN')}`}
        action={
          <Link href="/orders/products" className="ch-btn ch-btn-secondary">
            Quay lại danh sách
          </Link>
        }
      />

      <div className="ch-detail-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <section className="ch-card">
            <h2 className="ch-card-title">Sản phẩm đã đặt</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {order.items.map((item) => (
                <div key={item.id} className="ch-summary-row">
                  <div>
                    <strong>{item.productNameSnapshot}</strong>
                    <div className="ch-muted-note">
                      SKU: {item.skuSnapshot} | SL: {item.quantity} x {formatVnd(item.unitPrice)}
                    </div>
                  </div>
                  <strong>{formatVnd(item.lineTotal)}</strong>
                </div>
              ))}
            </div>
          </section>

          {order.address && (
            <section className="ch-card">
              <h2 className="ch-card-title">Thông tin giao hàng</h2>
              <p>
                <strong>{order.address.recipientName}</strong> - {order.address.recipientPhone}
              </p>
              <p className="ch-muted-note">{order.address.fullAddress}</p>
            </section>
          )}
        </div>

        <aside className="ch-cart-summary">
          <h2 className="ch-card-title">Thông tin thanh toán</h2>
          <div className="ch-summary-row">
            <span>Trạng thái đơn</span>
            <StatusBadge status={order.orderStatus} />
          </div>
          <div className="ch-summary-row">
            <span>Thanh toán</span>
            <StatusBadge status={order.paymentStatus} />
          </div>
          <div className="ch-summary-row">
            <span>Phương thức</span>
            <strong>{translatePaymentMethod(order.paymentMethod ?? '')}</strong>
          </div>
          <hr className="ch-divider" />
          <div className="ch-summary-row">
            <span>Tạm tính</span>
            <span>{formatVnd(order.subtotalAmount)}</span>
          </div>
          <div className="ch-summary-row">
            <span>Phí vận chuyển</span>
            <span>{formatVnd(order.shippingFee)}</span>
          </div>
          <div className="ch-summary-row ch-summary-total">
            <span>Tổng cộng</span>
            <strong>{formatVnd(order.totalAmount)}</strong>
          </div>

          {payment?.methodCode === 'BANK_TRANSFER' &&
            payment.status === 'PENDING' &&
            payment.bankTransfer && (
              <div className="ch-bank-box">
                <h3>Thông tin chuyển khoản</h3>
                <p>Ngân hàng: {payment.bankTransfer.bankName}</p>
                <p>STK: {payment.bankTransfer.accountNumber}</p>
                <p>Chủ TK: {payment.bankTransfer.accountName}</p>
                <p>Nội dung: {payment.bankTransfer.content}</p>
                <p>Mã tham chiếu: {payment.bankTransfer.reference}</p>
              </div>
            )}

          {canCancel && (
            <PrimaryButton
              type="button"
              variant="danger"
              disabled={cancelling}
              onClick={() => void handleCancelOrder()}
            >
              {cancelling ? 'Đang hủy...' : 'Hủy đơn hàng'}
            </PrimaryButton>
          )}
        </aside>
      </div>
    </PageContainer>
  );
}

export default function ProductOrderDetailPage() {
  return (
    <ProtectedRoute>
      <ProductOrderDetailContent />
    </ProtectedRoute>
  );
}
