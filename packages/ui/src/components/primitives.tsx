import React, { useId } from 'react';
import { ChButton } from './ChButton.js';
import { ChStatusBadge, type ChBadgeTone } from './ChStatusBadge.js';

export interface ChSkeletonProps {
  height?: number | string;
  width?: number | string;
  variant?: 'text' | 'card' | 'row';
}

export function ChSkeleton({
  height,
  width = '100%',
  variant = 'text',
}: ChSkeletonProps): React.JSX.Element {
  const resolvedHeight =
    height ?? (variant === 'card' ? '180px' : variant === 'row' ? '44px' : '16px');
  return (
    <div
      aria-hidden="true"
      className="ch-skeleton"
      style={{
        height: typeof resolvedHeight === 'number' ? `${resolvedHeight}px` : resolvedHeight,
        width: typeof width === 'number' ? `${width}px` : width,
      }}
    />
  );
}

export interface ChSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  helperText?: string;
}

export function ChSelect({
  label,
  error,
  helperText,
  required,
  id,
  className = '',
  children,
  ...rest
}: ChSelectProps): React.JSX.Element {
  const autoId = useId();
  const selectId = id ?? autoId;
  const errorId = `${selectId}-err`;
  const helpId = `${selectId}-help`;

  return (
    <div className="ch-field">
      <label htmlFor={selectId} className="ch-field__label">
        {label}
        {required ? <span className="ch-field__req">*</span> : null}
      </label>
      <select
        id={selectId}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : helperText ? helpId : undefined}
        className={['ch-input', error ? 'ch-input--error' : '', className]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {children}
      </select>
      {error ? (
        <span id={errorId} className="ch-field__error" role="alert">
          {error}
        </span>
      ) : helperText ? (
        <span id={helpId} className="ch-field__hint">
          {helperText}
        </span>
      ) : null}
    </div>
  );
}

export interface ChCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function ChCheckbox({
  checked,
  onChange,
  label,
  disabled = false,
}: ChCheckboxProps): React.JSX.Element {
  return (
    <label className="ch-checkbox">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

export interface ChKpiMetricProps {
  label: string;
  value: string | number;
  delta?: string;
  tone?: ChBadgeTone;
  loading?: boolean;
}

export function ChKpiMetric({
  label,
  value,
  delta,
  tone = 'info',
  loading = false,
}: ChKpiMetricProps): React.JSX.Element {
  return (
    <div className={`ch-kpi ch-kpi--${tone}`}>
      <span className="ch-kpi__label">{label}</span>
      {loading ? (
        <ChSkeleton height={28} width="65%" />
      ) : (
        <strong className="ch-kpi__value">{value}</strong>
      )}
      {delta ? <span className="ch-kpi__delta">{delta}</span> : null}
    </div>
  );
}

export interface ChServiceCardProps {
  title: string;
  description: string;
  priceVnd: number | string;
  durationMinutes: number;
  imageUrl?: string;
  category?: string;
  selected?: boolean;
  onSelect?: () => void;
}

export function ChServiceCard({
  title,
  description,
  priceVnd,
  durationMinutes,
  imageUrl,
  category,
  selected = false,
  onSelect,
}: ChServiceCardProps): React.JSX.Element {
  return (
    <article className={`ch-card ${selected ? 'ch-card--selected' : ''}`.trim()}>
      {imageUrl ? (
        <div className="ch-card__media">
          <img src={imageUrl} alt={title} loading="lazy" />
        </div>
      ) : null}
      <div className="ch-card__body">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {category ? <ChStatusBadge tone="info" label={category} dot={false} /> : <span />}
          <span style={{ fontSize: '12.5px', color: 'var(--ch-muted)', fontWeight: 600 }}>
            {durationMinutes} phút
          </span>
        </div>
        <h3 className="ch-card__title">{title}</h3>
        <p className="ch-card__desc">{description}</p>
      </div>
      <div className="ch-card__footer">
        <span className="ch-card__price">{Number(priceVnd).toLocaleString('vi-VN')} đ</span>
        {onSelect ? (
          <ChButton size="sm" variant={selected ? 'secondary' : 'primary'} onClick={onSelect}>
            {selected ? 'Đã chọn' : 'Chọn dịch vụ'}
          </ChButton>
        ) : null}
      </div>
    </article>
  );
}

export interface ChProductCardProps {
  name: string;
  priceVnd: number | string;
  stockAvailable: number;
  imageUrl?: string;
  onAddToCart?: () => void;
}

export function ChProductCard({
  name,
  priceVnd,
  stockAvailable,
  imageUrl,
  onAddToCart,
}: ChProductCardProps): React.JSX.Element {
  const outOfStock = stockAvailable <= 0;
  const lowStock = stockAvailable > 0 && stockAvailable <= 5;

  return (
    <article className="ch-card">
      {imageUrl ? (
        <div
          style={{ aspectRatio: '1 / 1', overflow: 'hidden', background: 'var(--ch-surface-alt)' }}
        >
          <img
            src={imageUrl}
            alt={name}
            loading="lazy"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </div>
      ) : null}
      <div className="ch-card__body">
        <h3 className="ch-card__title">{name}</h3>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span className="ch-card__price">{Number(priceVnd).toLocaleString('vi-VN')} đ</span>
          {outOfStock ? (
            <ChStatusBadge tone="danger" label="Hết hàng" />
          ) : lowStock ? (
            <ChStatusBadge tone="warn" label={`Còn ${stockAvailable}`} />
          ) : (
            <ChStatusBadge tone="success" label="Còn hàng" />
          )}
        </div>
        {onAddToCart ? (
          <ChButton size="sm" fullWidth disabled={outOfStock} onClick={onAddToCart}>
            {outOfStock ? 'Tạm hết hàng' : 'Thêm vào giỏ hàng'}
          </ChButton>
        ) : null}
      </div>
    </article>
  );
}

export interface ChDataTableColumn<T> {
  key: string;
  header: string;
  numeric?: boolean;
  render: (row: T) => React.ReactNode;
}

export interface ChDataTableProps<T> {
  columns: ReadonlyArray<ChDataTableColumn<T>>;
  rows: ReadonlyArray<T>;
  rowKey: (row: T) => string | number;
  loading?: boolean;
  emptyState?: React.ReactNode;
  pagination?: React.ReactNode;
  onRowClick?: (row: T) => void;
}

export function ChDataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyState,
  pagination,
  onRowClick,
}: ChDataTableProps<T>): React.JSX.Element {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="ch-table-wrap">
        <table className="ch-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key}>{col.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan={columns.length}>
                    <ChSkeleton variant="row" height={24} />
                  </td>
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={{ textAlign: 'center', padding: '24px' }}>
                  {emptyState ?? 'Không có dữ liệu.'}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {columns.map((col) => (
                    <td key={col.key} data-numeric={col.numeric ? 'true' : undefined}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {pagination ? <div>{pagination}</div> : null}
    </div>
  );
}

export interface ChDialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function ChDialog({
  open,
  title,
  onClose,
  children,
  footer,
}: ChDialogProps): React.JSX.Element | null {
  if (!open) return null;
  return (
    <div
      className="ch-dialog-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="ch-dialog">
        <div className="ch-dialog__head">
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--ch-ink)' }}>
            {title}
          </h2>
          <button
            type="button"
            className="ch-btn ch-btn--ghost ch-btn--sm"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="ch-dialog__body">{children}</div>
        {footer ? <div className="ch-dialog__foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export interface ChDrawerProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function ChDrawer({
  open,
  title,
  onClose,
  children,
}: ChDrawerProps): React.JSX.Element | null {
  if (!open) return null;
  return (
    <div
      className="ch-drawer-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside role="dialog" aria-modal="true" aria-label={title} className="ch-drawer">
        <div className="ch-dialog__head">
          <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--ch-ink)' }}>
            {title}
          </h2>
          <button
            type="button"
            className="ch-btn ch-btn--ghost ch-btn--sm"
            aria-label="Đóng ngăn kéo"
            onClick={onClose}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="ch-dialog__body">{children}</div>
      </aside>
    </div>
  );
}

export interface ChEmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function ChEmptyState({ title, description, action }: ChEmptyStateProps): React.JSX.Element {
  return (
    <div className="ch-state-box">
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--ch-muted)"
        strokeWidth="1.75"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M3 10h18" />
      </svg>
      <strong style={{ fontSize: '15px', color: 'var(--ch-ink)' }}>{title}</strong>
      {description ? (
        <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ch-muted)', maxWidth: '380px' }}>
          {description}
        </p>
      ) : null}
      {action ? <div style={{ marginTop: '4px' }}>{action}</div> : null}
    </div>
  );
}

export interface ChErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ChErrorState({ message, onRetry }: ChErrorStateProps): React.JSX.Element {
  return (
    <div className="ch-state-box ch-state-box--error" role="alert">
      <strong style={{ fontSize: '14.5px', color: 'var(--ch-danger)' }}>{message}</strong>
      {onRetry ? (
        <ChButton variant="secondary" size="sm" onClick={onRetry}>
          Thử lại
        </ChButton>
      ) : null}
    </div>
  );
}

export interface ChPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function ChPagination({
  page,
  totalPages,
  onPageChange,
}: ChPaginationProps): React.JSX.Element | null {
  if (totalPages <= 1) return null;
  return (
    <nav className="ch-pagination" aria-label="Phân trang">
      <ChButton
        variant="secondary"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Trang trước
      </ChButton>
      <span style={{ fontSize: '13.5px', color: 'var(--ch-muted)', fontWeight: 600 }}>
        Trang {page} / {totalPages}
      </span>
      <ChButton
        variant="secondary"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Trang sau
      </ChButton>
    </nav>
  );
}

export interface ChToastProps {
  tone?: 'info' | 'success' | 'warn' | 'danger';
  message: string;
  onClose?: () => void;
}

export function ChToast({ tone = 'info', message, onClose }: ChToastProps): React.JSX.Element {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`ch-toast ch-toast--${tone}`}>
      <span>{message}</span>
      {onClose ? (
        <button
          type="button"
          className="ch-btn ch-btn--ghost ch-btn--sm"
          aria-label="Đóng thông báo"
          onClick={onClose}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
