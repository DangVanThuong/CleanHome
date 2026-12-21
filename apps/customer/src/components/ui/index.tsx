'use client';

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';

export function PageContainer({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`ch-container ${className}`.trim()}>{children}</div>;
}

export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="ch-section-heading">
      <div>
        <h2 className="ch-section-title">{title}</h2>
        {subtitle ? <p className="ch-section-subtitle">{subtitle}</p> : null}
      </div>
      {action ? <div>{action}</div> : null}
    </div>
  );
}

export function Loading({ label = 'Đang tải dữ liệu...' }: { label?: string }) {
  return (
    <div className="ch-state-box" role="status" aria-live="polite">
      <div className="ch-spinner" aria-hidden="true" />
      <p className="ch-state-text">{label}</p>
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
    <div className="ch-state-box">
      <h3 className="ch-state-title">{title}</h3>
      {description ? <p className="ch-state-text">{description}</p> : null}
      {action ? <div className="ch-state-action">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'Đã xảy ra lỗi',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="ch-state-box ch-state-error" role="alert">
      <h3 className="ch-state-title">{title}</h3>
      <p className="ch-state-text">{message}</p>
      {onRetry ? (
        <div className="ch-state-action">
          <PrimaryButton type="button" onClick={onRetry}>
            Thử lại
          </PrimaryButton>
        </div>
      ) : null}
    </div>
  );
}

export interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  fullWidth?: boolean;
}

export function PrimaryButton({
  variant = 'primary',
  fullWidth = false,
  className = '',
  children,
  ...rest
}: PrimaryButtonProps) {
  return (
    <button
      className={`ch-btn ch-btn-${variant} ${fullWidth ? 'ch-btn-full' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface FormInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function FormInput({ label, error, id, className = '', ...rest }: FormInputProps) {
  const inputId = id ?? rest.name ?? label;
  return (
    <div className="ch-form-field">
      <label htmlFor={inputId} className="ch-form-label">
        {label}
      </label>
      <input
        id={inputId}
        className={`ch-form-control ${error ? 'ch-form-control-error' : ''} ${className}`.trim()}
        {...rest}
      />
      {error ? <p className="ch-form-error">{error}</p> : null}
    </div>
  );
}

export interface FormSelectOption {
  value: string;
  label: string;
}

export interface FormSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: readonly FormSelectOption[];
  error?: string;
}

export function FormSelect({
  label,
  options,
  error,
  id,
  className = '',
  ...rest
}: FormSelectProps) {
  const selectId = id ?? rest.name ?? label;
  return (
    <div className="ch-form-field">
      <label htmlFor={selectId} className="ch-form-label">
        {label}
      </label>
      <select
        id={selectId}
        className={`ch-form-control ${error ? 'ch-form-control-error' : ''} ${className}`.trim()}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error ? <p className="ch-form-error">{error}</p> : null}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="ch-modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="ch-modal-panel">
        <div className="ch-modal-header">
          <h3 className="ch-modal-title">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="ch-modal-close"
            aria-label="Đóng hộp thoại"
          >
            ✕
          </button>
        </div>
        <div className="ch-modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav className="ch-pagination" aria-label="Phân trang">
      <PrimaryButton
        type="button"
        variant="secondary"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Trước
      </PrimaryButton>
      <span className="ch-pagination-info">
        Trang {page} / {totalPages}
      </span>
      <PrimaryButton
        type="button"
        variant="secondary"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Sau
      </PrimaryButton>
    </nav>
  );
}
