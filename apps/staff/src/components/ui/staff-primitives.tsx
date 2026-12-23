'use client';

import type { ReactNode } from 'react';
import type { StaffLeaveStatus, StaffScheduleStatus } from '@cleanhome/contracts';
import { ChConfirmDialog, UiLoader } from '@cleanhome/ui';

export function formatDateTimeVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatTimeVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function computeDurationMinutes(startIso: string, endIso: string): number {
  const diff = new Date(endIso).getTime() - new Date(startIso).getTime();
  if (!Number.isFinite(diff) || diff <= 0) return 0;
  return Math.round(diff / 60_000);
}

const JOB_STATUS_META: Record<string, { label: string; tone: string }> = {
  ASSIGNED: { label: 'Đã phân công', tone: 'assigned' },
  ACCEPTED: { label: 'Đã tiếp nhận', tone: 'assigned' },
  IN_PROGRESS: { label: 'Đang thực hiện', tone: 'in_progress' },
  COMPLETED: { label: 'Hoàn thành', tone: 'completed' },
  CANCELLED: { label: 'Đã hủy', tone: 'cancelled' },
  PENDING: { label: 'Chờ duyệt', tone: 'in_progress' },
  APPROVED: { label: 'Đã duyệt', tone: 'completed' },
  REJECTED: { label: 'Từ chối', tone: 'cancelled' },
  ACTIVE: { label: 'Đang làm việc', tone: 'completed' },
  ON_LEAVE: { label: 'Đang nghỉ phép', tone: 'in_progress' },
  INACTIVE: { label: 'Tạm ngưng', tone: 'neutral' },
  AVAILABLE: { label: 'Sẵn sàng', tone: 'completed' },
  UNAVAILABLE: { label: 'Không khả dụng', tone: 'neutral' },
  VERIFIED: { label: 'Đã xác minh', tone: 'completed' },
};

export function JobStatusBadge({
  status,
  label,
}: {
  status: StaffScheduleStatus | StaffLeaveStatus | string;
  label?: string;
}) {
  const key = String(status).toUpperCase();
  const meta = JOB_STATUS_META[key] ?? { label: status, tone: 'neutral' };
  return (
    <span className={`sw-badge sw-badge--${meta.tone}`}>
      <span className="sw-badge-dot" aria-hidden="true" />
      {label ?? meta.label}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="sw-page-header">
      <div>
        {eyebrow ? <span className="sw-page-eyebrow">{eyebrow}</span> : null}
        <h1 className="sw-page-title">{title}</h1>
        {subtitle ? <p className="sw-page-subtitle">{subtitle}</p> : null}
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'default',
  icon,
}: {
  label: string;
  value: number | string;
  hint?: string;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  icon?: ReactNode;
}) {
  const toneClass = tone === 'default' ? '' : `is-${tone}`;
  return (
    <div className="sw-stat-card">
      <div>
        <div className="sw-stat-label">{label}</div>
        <strong className={`sw-stat-value sw-mono ${toneClass}`}>{value}</strong>
        {hint ? <div className="sw-stat-hint">{hint}</div> : null}
      </div>
      {icon ? (
        <div className="sw-stat-icon" aria-hidden="true">
          {icon}
        </div>
      ) : null}
    </div>
  );
}

export function FormField({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id?: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="sw-field">
      <label htmlFor={id} className="sw-label">
        {label}
        {required ? <span style={{ color: 'var(--sw-danger)' }}> *</span> : null}
      </label>
      {children}
      {error ? (
        <span className="sw-field-error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="sw-field-hint">{hint}</span>
      ) : null}
    </div>
  );
}

export function LoadingState({ label = 'Đang tải dữ liệu...' }: { label?: string }) {
  return (
    <div className="sw-state-box">
      <UiLoader label={label} />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="sw-state-box">
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action ? <div style={{ marginTop: '6px' }}>{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'Đã xảy ra lỗi khi tải dữ liệu',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="sw-state-box" role="alert" style={{ borderColor: 'var(--sw-danger-border)' }}>
      <h3 style={{ color: 'var(--sw-danger)' }}>{title}</h3>
      <p>{message}</p>
      {onRetry ? (
        <button type="button" className="sw-btn sw-btn-secondary sw-btn-sm" onClick={onRetry}>
          Thử tải lại
        </button>
      ) : null}
    </div>
  );
}

export function Toast({
  type,
  message,
  onClose,
}: {
  type: 'success' | 'error';
  message: string;
  onClose?: () => void;
}) {
  return (
    <div className={`sw-toast sw-toast--${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          style={{
            border: 'none',
            background: 'transparent',
            color: 'inherit',
            fontWeight: 800,
            cursor: 'pointer',
            padding: '2px 6px',
          }}
        >
          ×
        </button>
      ) : null}
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  loading,
  badge,
  title,
  description,
  confirmLabel,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  loading?: boolean;
  badge?: string;
  title: string;
  description: string;
  confirmLabel: string;
}) {
  return (
    <ChConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      loading={loading}
      badge={badge}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
    />
  );
}
