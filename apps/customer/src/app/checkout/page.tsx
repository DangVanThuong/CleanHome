'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  PaymentDto,
  PaymentMethodCode,
  ProductOrderDto,
  UserAddressDto,
} from '@cleanhome/contracts';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { ErrorState, Loading, PageContainer, PrimaryButton, SectionHeading } from '@/components/ui';
import { useCart } from '@/hooks/use-cart';
import { orderService } from '@/services/order.service';
import { paymentService } from '@/services/payment.service';
import { userService } from '@/services/user.service';

function formatVnd(amount: number | string): string {
  const num = typeof amount === 'string' ? Number(amount) : amount;
  return `${(Number.isFinite(num) ? num : 0).toLocaleString('vi-VN')} đ`;
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Có lỗi xảy ra. Vui lòng thử lại.';
}

const PAYMENT_METHODS: Array<{
  code: PaymentMethodCode;
  label: string;
  description: string;
}> = [
  {
    code: 'CASH',
    label: 'Thanh toán tiền mặt (COD)',
    description: 'Thanh toán bằng tiền mặt khi nhận hàng.',
  },
  {
    code: 'BANK_TRANSFER',
    label: 'Chuyển khoản ngân hàng',
    description: 'Chuyển khoản theo thông tin tài khoản và mã tham chiếu do hệ thống cung cấp.',
  },
  {
    code: 'VNPAY',
    label: 'Thanh toán qua VNPay',
    description: 'Chuyển hướng đến cổng thanh toán VNPay để thanh toán trực tuyến.',
  },
];

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ch-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function CheckoutContent() {
  const router = useRouter();
  const { items, estimatedSubtotal, clearCart } = useCart();

  const [addresses, setAddresses] = useState<UserAddressDto[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodCode>('CASH');
  const [customerNote, setCustomerNote] = useState('');

  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [createdOrder, setCreatedOrder] = useState<ProductOrderDto | null>(null);
  const [createdPayment, setCreatedPayment] = useState<PaymentDto | null>(null);

  const orderIdempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const paymentIdempotencyKeyRef = useRef<string>(createIdempotencyKey());

  const hasValidItems = useMemo(
    () =>
      items.length > 0 &&
      items.every(
        (item) =>
          item.productId > 0 &&
          item.sku.trim().length > 0 &&
          (item.variantId === null || item.variantId > 0) &&
          item.quantity >= 1,
      ),
    [items],
  );

  useEffect(() => {
    if (!createdOrder && items.length === 0) {
      router.replace('/cart');
    }
  }, [createdOrder, items.length, router]);

  useEffect(() => {
    let active = true;
    async function loadAddresses() {
      setLoadingAddresses(true);
      setAddressError(null);
      try {
        const list = await userService.listMyAddresses();
        if (!active) return;
        setAddresses(list);
        const defaultAddr = list.find((a: UserAddressDto) => a.isDefault) ?? list[0] ?? null;
        setSelectedAddressId(defaultAddr ? defaultAddr.id : null);
      } catch (err) {
        if (!active) return;
        setAddressError(getErrorMessage(err));
      } finally {
        if (active) setLoadingAddresses(false);
      }
    }
    void loadAddresses();
    return () => {
      active = false;
    };
  }, []);

  async function handleCheckoutSubmit() {
    if (submitting) return;
    setSubmitError(null);

    if (!createdOrder) {
      if (!hasValidItems) {
        setSubmitError('Giỏ hàng không hợp lệ. Vui lòng kiểm tra lại sản phẩm và số lượng.');
        return;
      }
      if (!selectedAddressId) {
        setSubmitError('Vui lòng chọn địa chỉ giao hàng.');
        return;
      }
    }

    setSubmitting(true);
    try {
      let order = createdOrder;
      if (!order) {
        order = await orderService.createProductOrder(
          {
            addressId: selectedAddressId!,
            items: items.map((item) => ({
              productId: item.productId,
              variantId: item.variantId,
              quantity: item.quantity,
            })),
            paymentMethod,
            customerNote: customerNote.trim() ? customerNote.trim() : null,
          },
          orderIdempotencyKeyRef.current,
        );
        setCreatedOrder(order);
        clearCart();
      }

      const payment =
        createdPayment ??
        (await paymentService.createPayment(
          {
            orderId: order.id,
            orderType: 'PRODUCT_ORDER',
            method: paymentMethod,
          },
          paymentIdempotencyKeyRef.current,
        ));
      setCreatedPayment(payment);

      if (paymentMethod === 'VNPAY' && payment.paymentUrl) {
        window.location.assign(payment.paymentUrl);
        return;
      }

      router.push(`/payment/result?orderId=${order.id}&paymentId=${payment.id}`);
    } catch (err) {
      setSubmitError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (!createdOrder && items.length === 0) {
    return (
      <PageContainer>
        <Loading label="Đang chuyển về giỏ hàng..." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <SectionHeading
        title="Thanh toán đơn hàng"
        subtitle="Kiểm tra thông tin giao hàng, sản phẩm và chọn phương thức thanh toán"
      />

      {createdOrder && (
        <div className="ch-alert ch-alert-info" role="status">
          Đơn hàng <strong>{createdOrder.orderCode}</strong> đã được tạo thành công. Nếu bước thanh
          toán chưa hoàn tất, bạn có thể nhấn &quot;Thử thanh toán lại&quot; bên dưới mà không tạo
          lại đơn hàng.
        </div>
      )}

      {submitError && (
        <div className="ch-alert ch-alert-error" role="alert">
          {submitError}
        </div>
      )}

      <div className="ch-detail-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <section className="ch-card">
            <div className="ch-card-header-row">
              <h2 className="ch-card-title">1. Địa chỉ giao hàng</h2>
              <Link href="/addresses" className="ch-link">
                Quản lý địa chỉ
              </Link>
            </div>

            {loadingAddresses ? (
              <Loading label="Đang tải địa chỉ..." />
            ) : addressError ? (
              <ErrorState message={addressError} />
            ) : addresses.length === 0 ? (
              <div className="ch-empty-inline">
                <p>Bạn chưa có địa chỉ giao hàng nào.</p>
                <Link href="/addresses" className="ch-link">
                  Thêm địa chỉ mới
                </Link>
              </div>
            ) : (
              <div className="ch-radio-list">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`ch-radio-card ${selectedAddressId === addr.id ? 'is-selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="shippingAddress"
                      checked={selectedAddressId === addr.id}
                      disabled={Boolean(createdOrder) || submitting}
                      onChange={() => setSelectedAddressId(addr.id)}
                    />
                    <div>
                      <div className="ch-radio-title">
                        {addr.recipientName} - {addr.phone}{' '}
                        {addr.isDefault && <span className="ch-badge">Mặc định</span>}
                      </div>
                      <div className="ch-radio-desc">{addr.fullAddress}</div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </section>

          <section className="ch-card">
            <h2 className="ch-card-title">2. Phương thức thanh toán</h2>
            <div className="ch-radio-list">
              {PAYMENT_METHODS.map((method) => (
                <label
                  key={method.code}
                  className={`ch-radio-card ${paymentMethod === method.code ? 'is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === method.code}
                    disabled={Boolean(createdPayment) || submitting}
                    onChange={() => setPaymentMethod(method.code)}
                  />
                  <div>
                    <div className="ch-radio-title">{method.label}</div>
                    <div className="ch-radio-desc">{method.description}</div>
                  </div>
                </label>
              ))}
            </div>
          </section>

          <section className="ch-card">
            <h2 className="ch-card-title">3. Ghi chú đơn hàng</h2>
            <textarea
              className="ch-textarea"
              rows={3}
              placeholder="Ghi chú cho người giao hàng (không bắt buộc)"
              value={customerNote}
              disabled={Boolean(createdOrder) || submitting}
              onChange={(e) => setCustomerNote(e.target.value)}
            />
          </section>
        </div>

        <aside className="ch-cart-summary">
          <h2 className="ch-card-title">Tóm tắt đơn hàng</h2>

          {createdOrder ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {createdOrder.items.map((item) => (
                <div key={item.id} className="ch-summary-row">
                  <span>
                    {item.productNameSnapshot} ({item.skuSnapshot}) x{item.quantity}
                  </span>
                  <strong>{formatVnd(item.lineTotal)}</strong>
                </div>
              ))}
              <hr className="ch-divider" />
              <div className="ch-summary-row">
                <span>Tạm tính</span>
                <span>{formatVnd(createdOrder.subtotalAmount)}</span>
              </div>
              <div className="ch-summary-row">
                <span>Phí vận chuyển</span>
                <span>{formatVnd(createdOrder.shippingFee)}</span>
              </div>
              <div className="ch-summary-row ch-summary-total">
                <span>Tổng cộng</span>
                <strong>{formatVnd(createdOrder.totalAmount)}</strong>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {items.map((item) => (
                <div key={item.sku} className="ch-summary-row">
                  <span>
                    {item.productName} ({item.sku}) x{item.quantity}
                  </span>
                  <strong className="ch-num">{formatVnd(item.unitPrice * item.quantity)}</strong>
                </div>
              ))}
              <hr className="ch-divider" />
              <div className="ch-summary-row ch-summary-total">
                <span>Tạm tính dự kiến</span>
                <strong className="ch-num">{formatVnd(estimatedSubtotal)}</strong>
              </div>
              <p className="ch-muted-note">
                Số lượng sản phẩm được tạm giữ trong quá trình hoàn tất thanh toán. Tổng tiền chính
                thức sẽ được hệ thống xác nhận khi tạo đơn hàng.
              </p>
            </div>
          )}

          <PrimaryButton
            type="button"
            disabled={submitting || (!createdOrder && (!selectedAddressId || !hasValidItems))}
            onClick={() => void handleCheckoutSubmit()}
          >
            {submitting
              ? 'Đang xử lý...'
              : createdOrder
                ? 'Thử thanh toán lại'
                : 'Xác nhận đặt hàng'}
          </PrimaryButton>

          {!createdOrder && (
            <Link href="/cart" className="ch-link" style={{ textAlign: 'center' }}>
              Quay lại giỏ hàng
            </Link>
          )}
        </aside>
      </div>
    </PageContainer>
  );
}

export default function CheckoutPage() {
  return (
    <ProtectedRoute>
      <CheckoutContent />
    </ProtectedRoute>
  );
}
