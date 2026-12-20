export type AppRole = 'CUSTOMER' | 'STAFF' | 'ADMIN';

export type PaymentMethodCode = 'CASH' | 'BANK_TRANSFER' | 'VNPAY';

export type ServiceIdentifier =
  | 'api-gateway'
  | 'auth-service'
  | 'user-service'
  | 'catalog-service'
  | 'product-service'
  | 'order-service'
  | 'staff-service'
  | 'inventory-service'
  | 'payment-service';

export interface ApiSuccessEnvelope<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  error: ApiErrorDetail;
  correlationId: string;
}

export type DependencyCheckState = 'up' | 'down' | 'degraded' | 'not_configured';

export interface DatabaseHealthStatus {
  schema: string;
  status: DependencyCheckState;
  latencyMs?: number;
  expectedTables?: number;
  verifiedTables?: number;
  appliedMigrations?: number;
  poolClosed?: boolean;
  message?: string;
}

export interface ServiceHealthPayload {
  service: ServiceIdentifier;
  status: 'ok' | 'degraded';
  applicationStatus: 'alive';
  ready: boolean;
  version: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  responsibility: string;
  database?: DatabaseHealthStatus;
}

export interface GatewayDownstreamStatus {
  service: Exclude<ServiceIdentifier, 'api-gateway'>;
  url: string;
  status: 'up' | 'down' | 'degraded';
  httpStatus?: number;
  latencyMs: number;
  databaseSchema?: string;
  databaseStatus?: DependencyCheckState;
}

export interface GatewayAggregatedHealthPayload extends ServiceHealthPayload {
  downstream: GatewayDownstreamStatus[];
}
