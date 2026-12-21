import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type {
  ApiSuccessEnvelope,
  OrderPaymentStatus,
  ProductOrderDto,
  ServiceOrderDto,
} from '@cleanhome/contracts';
import { AppHttpError, readStringEnv } from '@cleanhome/shared';
import type { PaymentServiceConfig } from './config.js';

export class PaymentOrderClient {
  private readonly baseUrl: string;

  constructor(config: PaymentServiceConfig) {
    this.baseUrl = config.orderServiceUrl.replace(/\/+$/, '');
  }

  private signInternalAdminToken(actorUserId = 0): string {
    const secret = readStringEnv('JWT_ACCESS_SECRET');
    const issuer = readStringEnv('JWT_ISSUER', 'cleanhome-auth-service');
    const audience = readStringEnv('JWT_AUDIENCE', 'cleanhome-platform');
    return jwt.sign(
      {
        email: 'payment-service@cleanhome.internal',
        role: 'ADMIN',
        typ: 'access',
      },
      secret,
      {
        algorithm: 'HS256',
        issuer,
        audience,
        subject: String(actorUserId > 0 ? actorUserId : 1),
        jwtid: randomUUID(),
        expiresIn: '2m',
      },
    );
  }

  private signInternalServiceToken(): string {
    const internalSecret = process.env.INTERNAL_SERVICE_SECRET?.trim() ?? '';
    const isProd = (process.env.NODE_ENV ?? 'development') === 'production';
    let secret: string;
    if (isProd) {
      if (internalSecret.length < 32 || internalSecret.startsWith('replace_with_')) {
        throw new Error(
          'INTERNAL_SERVICE_SECRET must be configured with at least 32 characters in production.',
        );
      }
      const jwtAccessSecret = readStringEnv('JWT_ACCESS_SECRET');
      if (internalSecret === jwtAccessSecret) {
        throw new Error(
          'INTERNAL_SERVICE_SECRET must be distinct from JWT_ACCESS_SECRET in production.',
        );
      }
      secret = internalSecret;
    } else {
      secret = internalSecret.length >= 32 ? internalSecret : readStringEnv('JWT_ACCESS_SECRET');
    }
    return jwt.sign({ service: 'payment-service', typ: 'internal_service' }, secret, {
      algorithm: 'HS256',
      issuer: 'cleanhome-internal-service',
      audience: 'cleanhome-order-internal',
      subject: 'payment-service',
      jwtid: randomUUID(),
      expiresIn: '2m',
    });
  }

  public async fetchCustomerOrder(
    authorizationHeader: string,
    orderType: 'SERVICE_ORDER' | 'PRODUCT_ORDER',
    orderId: number,
  ): Promise<ServiceOrderDto | ProductOrderDto> {
    const pathSegment = orderType === 'SERVICE_ORDER' ? 'services' : 'products';
    let response: globalThis.Response;
    try {
      response = await fetch(`${this.baseUrl}/api/v1/orders/${pathSegment}/${orderId}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: authorizationHeader,
        },
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new AppHttpError(
        503,
        'ORDER_SERVICE_UNAVAILABLE',
        'Order service is temporarily unavailable.',
      );
    }

    if (response.status === 404) {
      throw new AppHttpError(
        404,
        'ORDER_NOT_FOUND',
        'Order not found or does not belong to the authenticated customer.',
      );
    }
    if (!response.ok) {
      throw new AppHttpError(
        502,
        'ORDER_SERVICE_ERROR',
        'Failed to verify order with Order Service.',
      );
    }

    const body = (await response.json()) as ApiSuccessEnvelope<ServiceOrderDto | ProductOrderDto>;
    return body.data;
  }

  public async syncOrderAfterPaymentSuccess(params: {
    orderType: 'SERVICE_ORDER' | 'PRODUCT_ORDER';
    orderId: number;
    paymentStatus: OrderPaymentStatus;
    confirmProductOrder: boolean;
    actorUserId?: number;
  }): Promise<void> {
    try {
      await fetch(
        `${this.baseUrl}/api/v1/orders/internal/${params.orderType}/${params.orderId}/payment-status`,
        {
          method: 'PATCH',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Internal-Service-Token': this.signInternalServiceToken(),
          },
          body: JSON.stringify({ paymentStatus: params.paymentStatus }),
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch {
      // Non-fatal if Order Service is momentarily restarting
    }

    if (params.confirmProductOrder && params.orderType === 'PRODUCT_ORDER') {
      try {
        await fetch(`${this.baseUrl}/api/v1/orders/admin/products/${params.orderId}/status`, {
          method: 'PATCH',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.signInternalAdminToken(params.actorUserId)}`,
          },
          body: JSON.stringify({
            status: 'CONFIRMED',
            reason: 'Payment confirmed',
          }),
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        // Order Service may already be CONFIRMED
      }
    }
  }
}
