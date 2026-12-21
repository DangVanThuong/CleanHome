import type { ApiErrorEnvelope } from '@cleanhome/contracts';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;
  public readonly correlationId?: string;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    details?: Record<string, unknown>;
    correlationId?: string;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.correlationId = params.correlationId;
  }
}

export function isApiErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as ApiErrorEnvelope).error?.code === 'string' &&
    typeof (value as ApiErrorEnvelope).error?.message === 'string'
  );
}

export function normalizeHttpError(status: number, body: unknown): ApiClientError {
  if (isApiErrorEnvelope(body)) {
    return new ApiClientError({
      status,
      code: body.error.code,
      message: body.error.message,
      details: body.error.details,
      correlationId: body.correlationId,
    });
  }

  const fallbackMessages: Record<number, { code: string; message: string }> = {
    400: { code: 'BAD_REQUEST', message: 'Dữ liệu gửi lên không hợp lệ.' },
    401: { code: 'UNAUTHORIZED', message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' },
    403: { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này.' },
    404: { code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu yêu cầu.' },
    409: { code: 'CONFLICT', message: 'Dữ liệu bị xung đột hoặc đã tồn tại.' },
    422: { code: 'UNPROCESSABLE_ENTITY', message: 'Dữ liệu không thể xử lý.' },
    500: { code: 'INTERNAL_SERVER_ERROR', message: 'Hệ thống đang bận. Vui lòng thử lại sau.' },
  };

  const fallback = fallbackMessages[status] ?? {
    code: 'HTTP_ERROR',
    message: 'Không thể kết nối đến máy chủ.',
  };

  return new ApiClientError({
    status,
    code: fallback.code,
    message: fallback.message,
  });
}
