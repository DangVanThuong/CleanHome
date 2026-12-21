import express, { type Express, type Request, type Response } from 'express';
import type {
  ApiSuccessEnvelope,
  GatewayAggregatedHealthPayload,
  GatewayDownstreamStatus,
  ServiceHealthPayload,
} from '@cleanhome/contracts';
import { createMicroserviceApp, isDirectExecution, startHttpServer } from '@cleanhome/shared';
import { createAuthGatewayRouter } from './auth-proxy.js';
import { createCatalogGatewayRouter } from './catalog-proxy.js';
import { type ApiGatewayConfig, getGatewayConfig } from './config.js';
import { createInventoryGatewayRouter } from './inventory-proxy.js';
import { createOrderGatewayRouter } from './order-proxy.js';
import { createPaymentGatewayRouter } from './payment-proxy.js';
import { createProductGatewayRouter } from './product-proxy.js';
import { createStaffGatewayRouter } from './staff-proxy.js';
import { createUploadGatewayRouter, resolveUploadsRootDir } from './upload-routes.js';
import { createUserGatewayRouter } from './user-proxy.js';

const RESPONSIBILITY =
  'Central API entrypoint, request routing, correlation tracking, and access boundary (never connects directly to MySQL).';

async function probeDownstreamServices(
  config: ApiGatewayConfig,
): Promise<GatewayDownstreamStatus[]> {
  return Promise.all(
    config.downstreamServices.map(async (target): Promise<GatewayDownstreamStatus> => {
      const startedAt = performance.now();
      try {
        const response = await fetch(`${target.baseUrl}/health/ready`, {
          method: 'GET',
          signal: AbortSignal.timeout(2500),
          headers: { Accept: 'application/json' },
        });
        const latencyMs = Math.round(performance.now() - startedAt);
        const body = (await response.json()) as ApiSuccessEnvelope<ServiceHealthPayload>;
        const dbState = body?.data?.database?.status;
        const serviceState: 'up' | 'down' | 'degraded' = response.ok
          ? 'up'
          : body?.data?.applicationStatus === 'alive'
            ? 'degraded'
            : 'down';
        return {
          service: target.service,
          url: target.baseUrl,
          status: serviceState,
          httpStatus: response.status,
          latencyMs,
          databaseSchema: body?.data?.database?.schema,
          databaseStatus: dbState,
        };
      } catch {
        return {
          service: target.service,
          url: target.baseUrl,
          status: 'down',
          latencyMs: Math.round(performance.now() - startedAt),
        };
      }
    }),
  );
}

export function createGatewayApp(overrides: Partial<ApiGatewayConfig> = {}): Express {
  const config: ApiGatewayConfig = {
    ...getGatewayConfig(),
    ...overrides,
  };

  return createMicroserviceApp({
    service: 'api-gateway',
    responsibility: RESPONSIBILITY,
    registerRoutes(expressApp: Express) {
      expressApp.get('/api/v1/health', async (_req: Request, res: Response) => {
        const downstream = await probeDownstreamServices(config);
        const allReady = downstream.every((item) => item.status === 'up');
        const payload: GatewayAggregatedHealthPayload = {
          service: 'api-gateway',
          status: allReady ? 'ok' : 'degraded',
          applicationStatus: 'alive',
          ready: allReady,
          version: '0.1.0',
          environment: config.environment,
          timestamp: new Date().toISOString(),
          uptimeSeconds: Math.floor(process.uptime()),
          responsibility: RESPONSIBILITY,
          downstream,
        };
        const envelope: ApiSuccessEnvelope<GatewayAggregatedHealthPayload> = { data: payload };
        res.status(200).json(envelope);
      });

      expressApp.use(
        '/api/v1/auth',
        createAuthGatewayRouter({
          authServiceUrl: config.authServiceUrl,
          jwtConfig: config.jwt,
        }),
      );

      expressApp.use(
        '/api/v1/users',
        createUserGatewayRouter({
          userServiceUrl: config.userServiceUrl,
          jwtConfig: config.jwt,
        }),
      );

      expressApp.use(
        '/api/v1/catalog',
        createCatalogGatewayRouter({
          catalogServiceUrl: config.catalogServiceUrl,
          jwtConfig: config.jwt,
        }),
      );

      expressApp.use(
        '/api/v1/products',
        createProductGatewayRouter({
          productServiceUrl: config.productServiceUrl,
          jwtConfig: config.jwt,
        }),
      );

      expressApp.use(
        '/api/v1/orders',
        createOrderGatewayRouter({
          orderServiceUrl: config.orderServiceUrl,
          jwtConfig: config.jwt,
        }),
      );

      expressApp.use(
        '/api/v1/staff',
        createStaffGatewayRouter({
          staffServiceUrl: config.staffServiceUrl,
          jwtConfig: config.jwt,
        }),
      );

      expressApp.use(
        '/api/v1/inventory',
        createInventoryGatewayRouter({
          inventoryServiceUrl: config.inventoryServiceUrl,
          jwtConfig: config.jwt,
        }),
      );

      expressApp.use('/uploads', express.static(resolveUploadsRootDir()));

      expressApp.use(
        '/api/v1/uploads',
        createUploadGatewayRouter({
          jwtConfig: config.jwt,
        }),
      );

      expressApp.use(
        '/api/v1/payments',
        createPaymentGatewayRouter({
          paymentServiceUrl: config.paymentServiceUrl,
          jwtConfig: config.jwt,
        }),
      );
    },
  });
}

if (isDirectExecution(import.meta.url)) {
  const config = getGatewayConfig();
  startHttpServer(createGatewayApp(config), {
    service: 'api-gateway',
    port: config.port,
  });
}
