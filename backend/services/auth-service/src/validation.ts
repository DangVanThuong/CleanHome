import { AppHttpError } from '@cleanhome/shared';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^(?:\+84|0)\d{8,11}$/;

function assertPlainObject(body: unknown): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
  return body as Record<string, unknown>;
}

export function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Email is required.');
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized.length === 0 || normalized.length > 191 || !EMAIL_PATTERN.test(normalized)) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Please provide a valid email address.');
  }
  return normalized;
}

export function validateStrongPassword(raw: unknown, fieldName = 'password'): string {
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', `${fieldName} is required.`);
  }
  const byteLength = Buffer.byteLength(raw, 'utf8');
  if (raw.length < 8 || byteLength > 72) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must be between 8 characters and 72 UTF-8 bytes.`,
    );
  }
  if (!/[A-Za-z]/.test(raw) || !/\d/.test(raw)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      `${fieldName} must contain at least one letter and one number.`,
    );
  }
  return raw;
}

export function normalizeOptionalPhone(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  if (typeof raw !== 'string') {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Phone number must be a string.');
  }
  const compact = raw.trim().replace(/[\s.-]/g, '');
  if (!PHONE_PATTERN.test(compact)) {
    throw new AppHttpError(
      400,
      'VALIDATION_ERROR',
      'Phone number format is invalid (expected 0xxxxxxxxx or +84xxxxxxxxx).',
    );
  }
  return compact;
}

export interface RegisterInput {
  email: string;
  password: string;
  phone: string | null;
}

export function validateRegisterInput(body: unknown): RegisterInput {
  const obj = assertPlainObject(body);

  // Enforce strict anti-privilege escalation on public registration
  if (
    'roleId' in obj ||
    'permissions' in obj ||
    'accountStatus' in obj ||
    ('role' in obj && obj.role !== undefined && obj.role !== 'CUSTOMER')
  ) {
    throw new AppHttpError(
      403,
      'ROLE_ESCALATION_FORBIDDEN',
      'Self-registration is strictly restricted to the CUSTOMER role.',
    );
  }

  return {
    email: normalizeEmail(obj.email),
    password: validateStrongPassword(obj.password, 'password'),
    phone: normalizeOptionalPhone(obj.phone),
  };
}

export interface LoginInput {
  email: string;
  password: string;
}

export function validateLoginInput(body: unknown): LoginInput {
  const obj = assertPlainObject(body);
  if (typeof obj.password !== 'string' || obj.password.length === 0 || obj.password.length > 256) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Password is required.');
  }
  return {
    email: normalizeEmail(obj.email),
    password: obj.password,
  };
}

export function validateRefreshTokenInput(body: unknown): { refreshToken: string } {
  const obj = assertPlainObject(body);
  if (
    typeof obj.refreshToken !== 'string' ||
    obj.refreshToken.trim().length === 0 ||
    obj.refreshToken.length > 4096
  ) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'refreshToken is required.');
  }
  return { refreshToken: obj.refreshToken.trim() };
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export function validateChangePasswordInput(body: unknown): ChangePasswordInput {
  const obj = assertPlainObject(body);
  if (
    typeof obj.currentPassword !== 'string' ||
    obj.currentPassword.length === 0 ||
    obj.currentPassword.length > 256
  ) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'currentPassword is required.');
  }
  const newPassword = validateStrongPassword(obj.newPassword, 'newPassword');
  if (newPassword === obj.currentPassword) {
    throw new AppHttpError(
      400,
      'PASSWORD_UNCHANGED',
      'newPassword must be different from currentPassword.',
    );
  }
  return {
    currentPassword: obj.currentPassword,
    newPassword,
  };
}

export function validateForgotPasswordInput(body: unknown): { email: string } {
  const obj = assertPlainObject(body);
  return {
    email: normalizeEmail(obj.email),
  };
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
}

export function validateResetPasswordInput(body: unknown): ResetPasswordInput {
  const obj = assertPlainObject(body);
  if (typeof obj.token !== 'string' || !/^[a-fA-F0-9]{32,128}$/.test(obj.token.trim())) {
    throw new AppHttpError(400, 'VALIDATION_ERROR', 'Valid reset token is required.');
  }
  return {
    token: obj.token.trim().toLowerCase(),
    newPassword: validateStrongPassword(obj.newPassword, 'newPassword'),
  };
}
