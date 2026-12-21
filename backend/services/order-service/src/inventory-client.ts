import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { ApiSuccessEnvelope, InventoryReservationDto } from '@cleanhome/contracts';
import { AppHttpError, readStringEnv } from '@cleanhome/shared';
import type { OrderServiceConfig } from './config.js';

export class OrderInventoryClient {
  private readonly baseUrl: string;
  private readonly enabled: boolean;

  constructor(config: OrderServiceConfig) {
    this.baseUrl = config.inventoryServiceUrl.replace(/\/+$/, '');
    this.enabled = config.enableInventoryIntegration;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private signInternalToken(): string {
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
    return jwt.sign(
      {
        service: 'order-service',
        typ: 'internal_service',
      },
      secret,
      {
        algorithm: 'HS256',
        issuer: 'cleanhome-internal-service',
        audience: 'cleanhome-inventory-internal',
        subject: 'order-service',
        jwtid: randomUUID(),
        expiresIn: '2m',
      },
    );
  }

  private async fetchWithRetry(
    url: string,
    init: RequestInit,
    retries = 1,
  ): Promise<globalThis.Response> {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        return await fetch(url, {
          ...init,
          signal: AbortSignal.timeout(5000),
        });
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  }

  public async reserveStock(params: {
    sku: string;
    quantity: number;
    productOrderId: number;
    productOrderCode: string;
    customerId: number;
    idempotencyKey: string;
    expiresInSeconds?: number;
  }): Promise<InventoryReservationDto> {
    let response: globalThis.Response;
    try {
      response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/inventory/internal/reservations`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Internal-Service-Token': this.signInternalToken(),
          },
          body: JSON.stringify(params),
        },
        1,
      );
    } catch {
      throw new AppHttpError(
        503,
        'INVENTORY_SERVICE_UNAVAILABLE',
        'Inventory service is temporarily unavailable to reserve stock.',
      );
    }

    if (response.status === 409) {
      throw new AppHttpError(
        409,
        'INSUFFICIENT_AVAILABLE_STOCK',
        `Insufficient stock available for SKU "${params.sku}".`,
      );
    }
    if (response.status === 404) {
      throw new AppHttpError(
        404,
        'INVENTORY_ITEM_NOT_FOUND',
        `Inventory record not found for SKU "${params.sku}".`,
      );
    }
    if (!response.ok) {
      throw new AppHttpError(
        502,
        'INVENTORY_RESERVATION_FAILED',
        `Failed to reserve stock for SKU "${params.sku}".`,
      );
    }

    const body = (await response.json()) as ApiSuccessEnvelope<InventoryReservationDto>;
    return body.data;
  }

  public async commitReservation(reservationId: number): Promise<InventoryReservationDto> {
    let response: globalThis.Response;
    try {
      response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/inventory/internal/reservations/${reservationId}/commit`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Internal-Service-Token': this.signInternalToken(),
          },
        },
        1,
      );
    } catch {
      throw new AppHttpError(
        503,
        'INVENTORY_SERVICE_UNAVAILABLE',
        'Inventory service is temporarily unavailable to commit reservation.',
      );
    }

    if (response.status === 409) {
      throw new AppHttpError(
        409,
        'INVALID_RESERVATION_STATE',
        `Reservation #${reservationId} cannot be committed in its current state.`,
      );
    }
    if (!response.ok) {
      throw new AppHttpError(
        502,
        'INVENTORY_COMMIT_FAILED',
        `Failed to commit reservation #${reservationId}.`,
      );
    }

    const body = (await response.json()) as ApiSuccessEnvelope<InventoryReservationDto>;
    return body.data;
  }

  public async releaseReservation(
    reservationId: number,
    reason: string,
  ): Promise<InventoryReservationDto> {
    let response: globalThis.Response;
    try {
      response = await this.fetchWithRetry(
        `${this.baseUrl}/api/v1/inventory/internal/reservations/${reservationId}/release`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Internal-Service-Token': this.signInternalToken(),
          },
          body: JSON.stringify({ reason }),
        },
        1,
      );
    } catch {
      throw new AppHttpError(
        503,
        'INVENTORY_SERVICE_UNAVAILABLE',
        'Inventory service is temporarily unavailable to release reservation.',
      );
    }

    if (response.status === 409) {
      throw new AppHttpError(
        409,
        'INVALID_RESERVATION_STATE',
        `Reservation #${reservationId} cannot be released in its current state.`,
      );
    }
    if (!response.ok) {
      throw new AppHttpError(
        502,
        'INVENTORY_RELEASE_FAILED',
        `Failed to release reservation #${reservationId}.`,
      );
    }

    const body = (await response.json()) as ApiSuccessEnvelope<InventoryReservationDto>;
    return body.data;
  }
}
