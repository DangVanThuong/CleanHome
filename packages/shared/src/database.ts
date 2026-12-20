import mysql, {
  type Pool,
  type PoolConnection,
  type ResultSetHeader,
  type RowDataPacket,
} from 'mysql2/promise';
import type { DatabaseHealthStatus } from '@cleanhome/contracts';
import { readPortEnv, readStringEnv } from './env.js';

export type SqlParam = string | number | bigint | boolean | Date | Buffer | null;

export interface ServiceDatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  connectionLimit: number;
  sslEnabled: boolean;
}

export interface IsolatedDatabaseOptions {
  expectedTables?: readonly string[];
}

function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return normalized === '127.0.0.1' || normalized === 'localhost' || normalized === '::1';
}

export function readServiceDatabaseConfig(
  envPrefix: string,
  defaultSchemaName: string,
): ServiceDatabaseConfig {
  const host = readStringEnv('DB_HOST', '127.0.0.1');
  const port = readPortEnv('DB_PORT', 3306);
  const database = readStringEnv(`${envPrefix}_DB_NAME`, defaultSchemaName);
  const user = readStringEnv(
    `${envPrefix}_DB_USER`,
    process.env.MYSQL_APP_USER?.trim() || 'cleanhome_dev',
  );
  const password = process.env[`${envPrefix}_DB_PASSWORD`] ?? process.env.MYSQL_APP_PASSWORD ?? '';
  const rawPoolLimit = Number(process.env.DB_POOL_LIMIT || 10);
  const connectionLimit =
    Number.isInteger(rawPoolLimit) && rawPoolLimit >= 1 && rawPoolLimit <= 100 ? rawPoolLimit : 10;
  const sslEnabled = process.env.DB_SSL_ENABLED === 'true';

  return {
    host,
    port,
    database,
    user,
    password,
    connectionLimit,
    sslEnabled,
  };
}

/**
 * Isolated MySQL 8.0 connection pool owned strictly by a single microservice.
 * Never shared across microservice boundaries.
 */
export class IsolatedMysqlDatabase {
  private pool: Pool | null = null;
  private closed = false;
  private readonly config: ServiceDatabaseConfig;
  private readonly expectedTables: readonly string[];

  constructor(config: ServiceDatabaseConfig, options: IsolatedDatabaseOptions = {}) {
    this.config = config;
    this.expectedTables = options.expectedTables ?? [];
  }

  public get schemaName(): string {
    return this.config.database;
  }

  public get isPoolClosed(): boolean {
    return this.closed;
  }

  public isConfigured(): boolean {
    return Boolean(this.config.password && !this.config.password.startsWith('replace_with_'));
  }

  public getPool(): Pool {
    if (this.closed) {
      throw new Error(
        `Database connection pool for schema "${this.config.database}" has already been closed.`,
      );
    }
    if (!this.isConfigured()) {
      throw new Error(
        `Database credentials for schema "${this.config.database}" are not configured in .env.`,
      );
    }
    if (!this.pool) {
      this.pool = mysql.createPool({
        host: this.config.host,
        port: this.config.port,
        database: this.config.database,
        user: this.config.user,
        password: this.config.password,
        waitForConnections: true,
        connectionLimit: this.config.connectionLimit,
        queueLimit: 0,
        connectTimeout: 5000,
        timezone: 'Z',
        charset: 'utf8mb4',
        decimalNumbers: false,
        multipleStatements: false,
        ...(this.config.sslEnabled
          ? { ssl: { rejectUnauthorized: true } }
          : { allowPublicKeyRetrieval: isLoopbackHost(this.config.host) }),
      });
    }
    return this.pool;
  }

  public async queryRows<T extends RowDataPacket[]>(
    sql: string,
    params: readonly SqlParam[] = [],
  ): Promise<T> {
    const [rows] = await this.getPool().execute<T>(sql, [...params]);
    return rows;
  }

  public async executeMutation(
    sql: string,
    params: readonly SqlParam[] = [],
  ): Promise<ResultSetHeader> {
    const [result] = await this.getPool().execute<ResultSetHeader>(sql, [...params]);
    return result;
  }

  /**
   * Executes a callback inside an ACID InnoDB transaction with automatic commit/rollback
   * and guaranteed connection release back to the service's pool.
   */
  public async withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
    const conn = await this.getPool().getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(conn);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback().catch(() => undefined);
      throw error;
    } finally {
      conn.release();
    }
  }

  public async checkHealth(): Promise<DatabaseHealthStatus> {
    if (this.closed) {
      return {
        schema: this.config.database,
        status: 'down',
        poolClosed: true,
        message: 'Database connection pool has been closed.',
      };
    }

    if (!this.isConfigured()) {
      return {
        schema: this.config.database,
        status: 'not_configured',
        poolClosed: false,
        message: 'Database credentials have not been configured in .env yet.',
      };
    }

    const startedAt = performance.now();
    let conn: PoolConnection | null = null;
    try {
      conn = await this.getPool().getConnection();
      const [pingRows] = await conn.execute<RowDataPacket[]>(
        'SELECT DATABASE() AS active_schema, 1 AS alive',
      );
      const activeSchema = String(pingRows[0]?.active_schema ?? '');
      if (activeSchema !== this.config.database) {
        return {
          schema: this.config.database,
          status: 'down',
          latencyMs: Math.round(performance.now() - startedAt),
          poolClosed: false,
          message: 'Active database schema mismatch detected.',
        };
      }

      const [tableRows] = await conn.execute<RowDataPacket[]>(
        'SELECT TABLE_NAME AS table_name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = ?',
        ['BASE TABLE'],
      );
      const existingTableSet = new Set(tableRows.map((row) => String(row.table_name)));

      let appliedMigrations = 0;
      if (existingTableSet.has('schema_migrations')) {
        const [migRows] = await conn.execute<RowDataPacket[]>(
          'SELECT COUNT(*) AS count FROM schema_migrations',
        );
        appliedMigrations = Number(migRows[0]?.count ?? 0);
      }

      const expectedCount = this.expectedTables.length;
      const verifiedCount =
        expectedCount > 0
          ? this.expectedTables.filter((t) => existingTableSet.has(t)).length
          : existingTableSet.size;

      const latencyMs = Math.round(performance.now() - startedAt);

      if (expectedCount > 0 && verifiedCount < expectedCount) {
        return {
          schema: this.config.database,
          status: 'degraded',
          latencyMs,
          expectedTables: expectedCount,
          verifiedTables: verifiedCount,
          appliedMigrations,
          poolClosed: false,
          message: `Schema is reachable, but ${expectedCount - verifiedCount} expected table(s) have not been migrated yet.`,
        };
      }

      return {
        schema: this.config.database,
        status: 'up',
        latencyMs,
        expectedTables: expectedCount || undefined,
        verifiedTables: verifiedCount,
        appliedMigrations,
        poolClosed: false,
      };
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error ? String(error.code) : 'DB_ERROR';
      return {
        schema: this.config.database,
        status: 'down',
        latencyMs: Math.round(performance.now() - startedAt),
        poolClosed: false,
        message: `MySQL connectivity check failed (${code}).`,
      };
    } finally {
      conn?.release();
    }
  }

  public async close(): Promise<void> {
    this.closed = true;
    if (this.pool) {
      const activePool = this.pool;
      this.pool = null;
      await activePool.end();
    }
  }
}
