import type { PaymentDto, PaymentMethodCode } from '@cleanhome/contracts';
import { apiRequest } from '@/lib/api-client';

export interface CreatePaymentPayload {
  orderId: number;
  orderType: 'SERVICE_ORDER' | 'PRODUCT_ORDER';
  method: PaymentMethodCode;
}

export interface VnpayReturnVerificationResult {
  RspCode: string;
  Message: string;
}

export const paymentService = {
  async createPayment(payload: CreatePaymentPayload, idempotencyKey: string): Promise<PaymentDto> {
    const res = await apiRequest<PaymentDto>('/payments', {
      method: 'POST',
      body: payload,
      idempotencyKey,
    });
    return res.data;
  },

  async getPaymentByOrderId(orderId: number): Promise<PaymentDto> {
    const res = await apiRequest<PaymentDto>(`/payments/order/${orderId}`);
    return res.data;
  },

  async getPaymentById(paymentId: number): Promise<PaymentDto> {
    const res = await apiRequest<PaymentDto>(`/payments/${paymentId}`);
    return res.data;
  },

  async verifyVnpayReturn(queryString: string): Promise<VnpayReturnVerificationResult> {
    const qs = queryString.startsWith('?') ? queryString : `?${queryString}`;
    const res = await apiRequest<VnpayReturnVerificationResult>(`/payments/vnpay/return${qs}`, {
      skipAuth: true,
    });
    return res.data;
  },
};
