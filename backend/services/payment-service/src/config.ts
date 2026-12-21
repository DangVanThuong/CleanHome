import { readPortEnv, readStringEnv } from '@cleanhome/shared';

export interface PaymentServiceConfig {
  port: number;
  orderServiceUrl: string;
  vnpayTmnCode: string;
  vnpayHashSecret: string;
  vnpayUrl: string;
  vnpayReturnUrl: string;
  vnpayIpnUrl: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
}

export function readPaymentServiceConfig(): PaymentServiceConfig {
  return {
    port: readPortEnv('PAYMENT_SERVICE_PORT', 4008),
    orderServiceUrl: readStringEnv('ORDER_SERVICE_URL', 'http://localhost:4005').replace(
      /\/+$/,
      '',
    ),
    vnpayTmnCode: readStringEnv('VNPAY_TMN_CODE', 'SANDBOX_TMN'),
    vnpayHashSecret: readStringEnv('VNPAY_HASH_SECRET', 'sandbox_vnpay_hash_secret_32_chars_min'),
    vnpayUrl:
      process.env.VNPAY_URL ||
      readStringEnv('VNPAY_PAYMENT_URL', 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'),
    vnpayReturnUrl: readStringEnv(
      'VNPAY_RETURN_URL',
      'http://localhost:4000/api/v1/payments/vnpay/return',
    ),
    vnpayIpnUrl: readStringEnv('VNPAY_IPN_URL', 'http://localhost:4000/api/v1/payments/vnpay/ipn'),
    bankName: readStringEnv('BANK_NAME', 'Vietcombank'),
    bankAccountNumber: readStringEnv('BANK_ACCOUNT_NUMBER', '0123456789'),
    bankAccountName: readStringEnv('BANK_ACCOUNT_NAME', 'CONG TY TNHH CLEANHOME 2.0'),
  };
}
