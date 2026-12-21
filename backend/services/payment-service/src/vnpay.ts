import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PaymentServiceConfig } from './config.js';

function formatVnpayDate(date: Date): string {
  // VNPay requires yyyyMMddHHmmss in GMT+7 (Asia/Ho_Chi_Minh)
  const gmt7 = new Date(date.getTime() + 7 * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    String(gmt7.getUTCFullYear()) +
    pad(gmt7.getUTCMonth() + 1) +
    pad(gmt7.getUTCDate()) +
    pad(gmt7.getUTCHours()) +
    pad(gmt7.getUTCMinutes()) +
    pad(gmt7.getUTCSeconds())
  );
}

function encodeVnpayValue(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, '+');
}

function buildSortedSignData(params: Record<string, string>): string {
  const keys = Object.keys(params)
    .filter((k) => k.startsWith('vnp_') && k !== 'vnp_SecureHash' && k !== 'vnp_SecureHashType')
    .sort();
  return keys.map((k) => `${encodeURIComponent(k)}=${encodeVnpayValue(params[k])}`).join('&');
}

export function computeVnpayHmacSha512(secret: string, signData: string): string {
  return createHmac('sha512', secret).update(signData, 'utf8').digest('hex');
}

export function buildVnpayPaymentUrl(
  config: PaymentServiceConfig,
  params: {
    txnRef: string;
    amountVnd: number;
    orderInfo: string;
    ipAddr: string;
    now?: Date;
  },
): string {
  const now = params.now ?? new Date();
  const expire = new Date(now.getTime() + 15 * 60_000);

  const vnpParams: Record<string, string> = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: config.vnpayTmnCode,
    vnp_Locale: 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: params.txnRef,
    vnp_OrderInfo: params.orderInfo,
    vnp_OrderType: 'other',
    vnp_Amount: String(Math.round(params.amountVnd * 100)),
    vnp_ReturnUrl: config.vnpayReturnUrl,
    vnp_IpAddr: params.ipAddr || '127.0.0.1',
    vnp_CreateDate: formatVnpayDate(now),
    vnp_ExpireDate: formatVnpayDate(expire),
  };

  const signData = buildSortedSignData(vnpParams);
  const secureHash = computeVnpayHmacSha512(config.vnpayHashSecret, signData);
  return `${config.vnpayUrl}?${signData}&vnp_SecureHash=${secureHash}`;
}

export function verifyVnpaySignature(
  config: PaymentServiceConfig,
  queryParams: Record<string, unknown>,
): boolean {
  const receivedHash =
    typeof queryParams.vnp_SecureHash === 'string' ? queryParams.vnp_SecureHash.toLowerCase() : '';
  if (!/^[a-f0-9]{128}$/.test(receivedHash)) {
    return false;
  }

  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(queryParams)) {
    if (typeof v === 'string' && k.startsWith('vnp_')) {
      normalized[k] = v;
    }
  }

  const signData = buildSortedSignData(normalized);
  const expectedHash = computeVnpayHmacSha512(config.vnpayHashSecret, signData).toLowerCase();

  try {
    return timingSafeEqual(Buffer.from(receivedHash, 'hex'), Buffer.from(expectedHash, 'hex'));
  } catch {
    return false;
  }
}
