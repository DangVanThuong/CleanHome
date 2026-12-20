import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  ServiceHealthPayload,
  ServiceIdentifier,
} from '@cleanhome/contracts';
import type { IsolatedMysqlDatabase } from './database.js';
import { readAllowedOrigins, readStringEnv } from './env.js';

export const CORRELATION_ID_HEADER = 'x-correlation-id';

export class AppHttpError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppHttpError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export interface MicroserviceBootstrapOptions {
  service: ServiceIdentifier;
  responsibility: string;
  version?: string;
  database?: IsolatedMysqlDatabase;
  allowedOrigins?: string[];
  registerRoutes?: (app: Express) => void;
}

export function getCorrelationId(req: Request): string {
  const incoming = req.header(CORRELATION_ID_HEADER);
  if (incoming && /^[A-Za-z0-9._-]{8,128}$/.test(incoming)) {
    return incoming;
  }
  return randomUUID();
}

export function createMicroserviceApp(options: MicroserviceBootstrapOptions): Express {
  const app = express();
  const environment = readStringEnv('NODE_ENV', 'development');
  const version = options.version ?? '0.1.0';
  const allowedOrigins = options.allowedOrigins ?? readAllowedOrigins();

  app.disable('x-powered-by');

  app.use((req: Request, res: Response, next: NextFunction) => {
    const correlationId = getCorrelationId(req);
    res.locals.correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppHttpError(403, 'ORIGIN_FORBIDDEN', 'Origin is not permitted.'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-Id', 'Idempotency-Key'],
      exposedHeaders: ['X-Correlation-Id'],
    }),
  );

  app.use(express.json({ limit: '256kb' }));

  const buildHealthPayload = async (checkDb: boolean): Promise<ServiceHealthPayload> => {
    const databaseStatus =
      checkDb && options.database ? await options.database.checkHealth() : undefined;
    const isReady = options.database ? databaseStatus?.status === 'up' : true;
    const overallStatus = !checkDb || isReady ? 'ok' : 'degraded';

    return {
      service: options.service,
      status: overallStatus,
      applicationStatus: 'alive',
      ready: checkDb ? isReady : true,
      version,
      environment,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      responsibility: options.responsibility,
      ...(databaseStatus ? { database: databaseStatus } : {}),
    };
  };

  app.get('/health/live', async (_req: Request, res: Response) => {
    const payload = await buildHealthPayload(false);
    const body: ApiSuccessEnvelope<ServiceHealthPayload> = { data: payload };
    res.status(200).json(body);
  });

  app.get('/health/ready', async (_req: Request, res: Response) => {
    const payload = await buildHealthPayload(true);
    const httpStatus = payload.ready ? 200 : 503;
    const body: ApiSuccessEnvelope<ServiceHealthPayload> = { data: payload };
    res.status(httpStatus).json(body);
  });

  app.get('/health', async (_req: Request, res: Response) => {
    const payload = await buildHealthPayload(true);
    const body: ApiSuccessEnvelope<ServiceHealthPayload> = { data: payload };
    res.status(200).json(body);
  });

  if (options.registerRoutes) {
    options.registerRoutes(app);
  }

  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new AppHttpError(404, 'ROUTE_NOT_FOUND', 'Requested endpoint does not exist.'));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const correlationId =
      typeof res.locals.correlationId === 'string' ? res.locals.correlationId : randomUUID();

    if (err instanceof AppHttpError) {
      const response: ApiErrorEnvelope = {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
        correlationId,
      };
      res.status(err.statusCode).json(response);
      return;
    }

    const isInvalidJson =
      err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400;

    if (isInvalidJson) {
      const response: ApiErrorEnvelope = {
        error: {
          code: 'INVALID_JSON',
          message: 'Request body contains malformed JSON.',
        },
        correlationId,
      };
      res.status(400).json(response);
      return;
    }

    console.error(
      JSON.stringify({
        level: 'error',
        service: options.service,
        correlationId,
        message: err instanceof Error ? err.message : 'Unhandled error',
      }),
    );

    const response: ApiErrorEnvelope = {
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected server error occurred.',
      },
      correlationId,
    };
    res.status(500).json(response);
  });

  return app;
}

export function startHttpServer(
  app: Express,
  options: { service: ServiceIdentifier; port: number; onShutdown?: () => Promise<void> },
): Server {
  const server = app.listen(options.port, () => {
    console.log(
      JSON.stringify({
        level: 'info',
        service: options.service,
        event: 'service_started',
        port: options.port,
        timestamp: new Date().toISOString(),
      }),
    );
  });

  let shuttingDown = false;
  const gracefulShutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(
      JSON.stringify({
        level: 'info',
        service: options.service,
        event: 'service_stopping',
        signal,
      }),
    );
    server.close(async () => {
      try {
        if (options.onShutdown) {
          await options.onShutdown();
        }
        process.exit(0);
      } catch (error) {
        console.error(
          JSON.stringify({
            level: 'error',
            service: options.service,
            event: 'shutdown_error',
            message: error instanceof Error ? error.message : 'Shutdown failed',
          }),
        );
        process.exit(1);
      }
    });
  };

  process.once('SIGINT', () => void gracefulShutdown('SIGINT'));
  process.once('SIGTERM', () => void gracefulShutdown('SIGTERM'));

  return server;
}
