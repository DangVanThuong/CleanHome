import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { ApiSuccessEnvelope, ServiceOrderDto, ServiceOrderStatus } from '@cleanhome/contracts';
import { AppHttpError, type JwtAuthConfig } from '@cleanhome/shared';
import type { StaffServiceConfig } from './config.js';

export class StaffOrderClient {
  private readonly config: StaffServiceConfig;
  private readonly jwtConfig: JwtAuthConfig;

  constructor(config: StaffServiceConfig, jwtConfig: JwtAuthConfig) {
    this.config = config;
    this.jwtConfig = jwtConfig;
  }

  private signInternalAdminToken(actorUserId: number): string {
    return jwt.sign(
      {
        email: 'staff-service@cleanhome.internal',
        role: 'ADMIN',
        typ: 'access',
      },
      this.jwtConfig.accessSecret,
      {
        algorithm: 'HS256',
        issuer: this.jwtConfig.issuer,
        audience: this.jwtConfig.audience,
        subject: String(actorUserId),
        jwtid: randomUUID(),
        expiresIn: '2m',
      },
    );
  }

  public async fetchServiceOrderForAssignment(
    authorizationHeader: string,
    serviceOrderId: number,
  ): Promise<ServiceOrderDto> {
    let response: globalThis.Response;
    try {
      response = await fetch(
        `${this.config.orderServiceUrl}/api/v1/orders/admin/services?limit=100`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: authorizationHeader,
          },
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch {
      throw new AppHttpError(
        503,
        'ORDER_SERVICE_UNAVAILABLE',
        'Order service is temporarily unavailable.',
      );
    }

    if (!response.ok) {
      throw new AppHttpError(
        502,
        'ORDER_SERVICE_ERROR',
        'Failed to retrieve service order from Order Service.',
      );
    }

    const body = (await response.json()) as ApiSuccessEnvelope<ServiceOrderDto[]>;
    const list = Array.isArray(body?.data) ? body.data : [];
    const matched = list.find((o) => o.id === serviceOrderId);
    if (!matched) {
      throw new AppHttpError(404, 'ORDER_NOT_FOUND', 'Service order not found.');
    }
    return matched;
  }

  public async syncServiceOrderStatus(
    serviceOrderId: number,
    targetStatus: ServiceOrderStatus,
    actorUserId: number,
    reason?: string,
  ): Promise<void> {
    const token = this.signInternalAdminToken(actorUserId);
    let response: globalThis.Response;
    try {
      response = await fetch(
        `${this.config.orderServiceUrl}/api/v1/orders/admin/services/${serviceOrderId}/status`,
        {
          method: 'PATCH',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: targetStatus,
            ...(reason ? { reason } : {}),
          }),
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch {
      throw new AppHttpError(
        503,
        'ORDER_SERVICE_UNAVAILABLE',
        'Order service is temporarily unavailable for status synchronization.',
      );
    }

    if (!response.ok) {
      const raw = await response.text();
      throw new AppHttpError(
        502,
        'ORDER_SYNC_FAILED',
        `Failed to sync order #${serviceOrderId} status to ${targetStatus}: ${raw}`,
      );
    }
  }
}
