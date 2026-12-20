import type { Express, Request, Response } from 'express';
import type {
  ApiSuccessEnvelope,
  GatewayAggregatedHealthPayload,
  GatewayDownstreamStatus,
  ServiceHealthPayload,
} from '@cleanhome/contracts';
import { createMicroserviceApp, isDirectExecution, startHttpServer } from '@cleanhome/shared';
import { getGatewayConfig } from './config.js';

const config = getGatewayConfig();
const RESPONSIBILITY =
  'Central API entrypoint, request routing, correlation tracking, and access boundary (never connects directly to MySQL).';

async function probeDownstreamServices(): Promise<GatewayDownstreamStatus[]> {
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

export function createGatewayApp(): Express {
  return createMicroserviceApp({
    service: 'api-gateway',
    responsibility: RESPONSIBILITY,
    registerRoutes(expressApp: Express) {
      expressApp.get('/api/v1/health', async (_req: Request, res: Response) => {
        const downstream = await probeDownstreamServices();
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
    },
  });
}

if (isDirectExecution(import.meta.url)) {
  startHttpServer(createGatewayApp(), {
    service: 'api-gateway',
    port: config.port,
  });
}
