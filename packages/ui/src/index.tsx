import React from 'react';

export const CLEANHOME_TOKENS = {
  // Premium Home Service & Modern Commerce (Ivory / Forest / Sage / Warm White / Charcoal)
  ink: '#242A27',
  blue: '#183F35',
  blueHover: '#112E26',
  deepBlue: '#0F2620',
  softBlue: '#DCE8DC',
  tintBg: '#DCE8DC',
  tintBorder: '#BDD3BE',

  // Dark Forest Surfaces
  navy: '#183F35',
  navyLine: '#28564A',
  navyMuted: '#C8DDD3',

  // Backgrounds & Borders
  bgMain: '#F8F8F3',
  bgSecondary: '#EEF3EC',
  surface: '#FFFFFF',
  surfaceAlt: '#F8F8F3',
  surfaceSubtle: '#F8F8F3',
  line: '#DFDDD4',
  lineStrong: '#C8C5B9',

  // Typography
  body: '#39433E',
  muted: '#58655F',
  mutedLight: '#6E7B74',

  // Semantic
  success: '#183F35',
  warning: '#9A5B13',
  danger: '#B42318',
  info: '#1D4ED8',
  accent: '#C95B3C',
} as const;

export interface BrandMarkProps {
  portalLabel: string;
  inverted?: boolean;
}

export function BrandMark({ portalLabel, inverted = false }: BrandMarkProps): React.JSX.Element {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.625rem',
        fontWeight: 800,
        fontSize: '1.125rem',
        letterSpacing: '-0.02em',
        color: inverted ? '#FFFFFF' : CLEANHOME_TOKENS.ink,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '2.25rem',
          height: '2.25rem',
          borderRadius: '0.625rem',
          backgroundColor: CLEANHOME_TOKENS.blue,
          color: '#FFFFFF',
          fontSize: '0.9375rem',
          fontWeight: 800,
          boxShadow: '0 2px 6px rgba(23, 105, 170, 0.18)',
        }}
      >
        CH
      </span>
      <span>CleanHome</span>
      <span
        style={{
          fontSize: '0.6875rem',
          fontWeight: 700,
          padding: '0.2rem 0.625rem',
          borderRadius: '999px',
          backgroundColor: inverted ? 'rgba(255,255,255,0.16)' : CLEANHOME_TOKENS.softBlue,
          border: `1px solid ${inverted ? 'rgba(255,255,255,0.28)' : CLEANHOME_TOKENS.tintBorder}`,
          color: inverted ? '#FFFFFF' : CLEANHOME_TOKENS.deepBlue,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}
      >
        {portalLabel}
      </span>
    </div>
  );
}

export interface PortalFoundationShellProps {
  portalName: 'Customer' | 'Staff' | 'Admin';
  title: string;
  subtitle: string;
  gatewayUrl: string;
  plannedModules: readonly string[];
}

export function PortalFoundationShell({
  portalName,
  title,
  subtitle,
  gatewayUrl,
  plannedModules,
}: PortalFoundationShellProps): React.JSX.Element {
  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: CLEANHOME_TOKENS.bgMain,
        color: CLEANHOME_TOKENS.ink,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <header
        style={{
          backgroundColor: CLEANHOME_TOKENS.surface,
          borderBottom: `1px solid ${CLEANHOME_TOKENS.line}`,
          padding: '1rem 1.5rem',
        }}
      >
        <div
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <BrandMark portalLabel={portalName} />
          <span
            style={{
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: CLEANHOME_TOKENS.muted,
            }}
          >
            CleanHome 2.0 · Light Design System
          </span>
        </div>
      </header>

      <main
        style={{
          maxWidth: '1200px',
          width: '100%',
          margin: '0 auto',
          padding: '2.5rem 1.5rem',
          flex: 1,
        }}
      >
        <section
          style={{
            backgroundColor: CLEANHOME_TOKENS.surfaceSubtle,
            border: `1px solid ${CLEANHOME_TOKENS.tintBorder}`,
            color: CLEANHOME_TOKENS.ink,
            borderRadius: '1.25rem',
            padding: '2.25rem',
            marginBottom: '2rem',
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: '0.8125rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: CLEANHOME_TOKENS.blue,
            }}
          >
            CleanHome 2.0 · {portalName} Application
          </p>
          <h1
            style={{
              margin: '0.75rem 0',
              fontSize: '2rem',
              lineHeight: 1.2,
              fontWeight: 800,
              color: CLEANHOME_TOKENS.ink,
            }}
          >
            {title}
          </h1>
          <p
            style={{
              margin: 0,
              maxWidth: '720px',
              fontSize: '1rem',
              lineHeight: 1.6,
              color: CLEANHOME_TOKENS.body,
            }}
          >
            {subtitle}
          </p>
        </section>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '1.5rem',
          }}
        >
          <section
            style={{
              backgroundColor: CLEANHOME_TOKENS.surface,
              border: `1px solid ${CLEANHOME_TOKENS.line}`,
              borderRadius: '1rem',
              padding: '1.5rem',
            }}
          >
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.125rem', fontWeight: 700 }}>
              Kết nối Kiến trúc
            </h2>
            <p
              style={{
                margin: '0 0 1rem',
                fontSize: '0.875rem',
                lineHeight: 1.6,
                color: CLEANHOME_TOKENS.muted,
              }}
            >
              Ứng dụng giao tiếp độc lập qua API Gateway thực tế.
            </p>
            <div
              style={{
                padding: '0.75rem 1rem',
                borderRadius: '0.75rem',
                backgroundColor: CLEANHOME_TOKENS.softBlue,
                border: `1px solid ${CLEANHOME_TOKENS.tintBorder}`,
                fontSize: '0.8125rem',
                fontWeight: 600,
                wordBreak: 'break-all',
              }}
            >
              API Gateway Endpoint: <code>{gatewayUrl}</code>
            </div>
          </section>

          <section
            style={{
              backgroundColor: CLEANHOME_TOKENS.surface,
              border: `1px solid ${CLEANHOME_TOKENS.line}`,
              borderRadius: '1rem',
              padding: '1.5rem',
            }}
          >
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.125rem', fontWeight: 700 }}>
              Module chính
            </h2>
            <ul
              style={{
                margin: 0,
                paddingLeft: '1.25rem',
                fontSize: '0.9rem',
                lineHeight: 1.8,
                color: CLEANHOME_TOKENS.muted,
              }}
            >
              {plannedModules.map((mod) => (
                <li key={mod}>{mod}</li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}

export type StatusTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

export function resolveStatusTone(status: string): StatusTone {
  const upper = status.toUpperCase();
  if (
    upper === 'SUCCESS' ||
    upper === 'PAID' ||
    upper === 'COMPLETED' ||
    upper === 'DELIVERED' ||
    upper === 'APPROVED' ||
    upper === 'ACTIVE'
  ) {
    return 'success';
  }
  if (
    upper === 'PENDING' ||
    upper === 'PENDING_CONFIRMATION' ||
    upper === 'AWAITING_ASSIGNMENT' ||
    upper === 'AWAITING_VERIFICATION' ||
    upper === 'PROCESSING' ||
    upper === 'ON_LEAVE'
  ) {
    return 'warning';
  }
  if (
    upper === 'FAILED' ||
    upper === 'CANCELLED' ||
    upper === 'EXPIRED' ||
    upper === 'REJECTED' ||
    upper === 'SUSPENDED' ||
    upper === 'LOCKED' ||
    upper === 'ARCHIVED' ||
    upper === 'INACTIVE'
  ) {
    return 'danger';
  }
  if (
    upper === 'CONFIRMED' ||
    upper === 'ASSIGNED' ||
    upper === 'ACCEPTED' ||
    upper === 'IN_PROGRESS' ||
    upper === 'SHIPPED'
  ) {
    return 'info';
  }
  return 'neutral';
}

const TONE_STYLES: Record<StatusTone, { bg: string; color: string; border: string }> = {
  success: {
    bg: 'var(--ch-success-bg)',
    color: 'var(--ch-success)',
    border: 'var(--ch-success-border)',
  },
  warning: {
    bg: 'var(--ch-warn-bg)',
    color: 'var(--ch-warn)',
    border: 'var(--ch-warn-border)',
  },
  danger: {
    bg: 'var(--ch-danger-bg)',
    color: 'var(--ch-danger)',
    border: 'var(--ch-danger-border)',
  },
  info: {
    bg: 'var(--ch-info-bg)',
    color: 'var(--ch-info)',
    border: 'var(--ch-info-border)',
  },
  neutral: {
    bg: 'var(--ch-surface-alt)',
    color: 'var(--ch-muted)',
    border: 'var(--ch-line)',
  },
};

const STATUS_VI_MAP: Record<string, string> = {
  PENDING: 'Chờ xử lý',
  PENDING_CONFIRMATION: 'Chờ xác nhận',
  AWAITING_ASSIGNMENT: 'Chờ phân công',
  AWAITING_VERIFICATION: 'Chờ xác minh',
  PROCESSING: 'Đang xử lý',
  CONFIRMED: 'Đã xác nhận',
  ASSIGNED: 'Đã phân công',
  ACCEPTED: 'Đã tiếp nhận',
  IN_PROGRESS: 'Đang thực hiện',
  COMPLETED: 'Hoàn thành',
  DELIVERED: 'Đã giao',
  SHIPPED: 'Đang giao',
  SHIPPING: 'Đang giao',
  PAID: 'Đã thanh toán',
  SUCCESS: 'Thành công',
  UNPAID: 'Chưa thanh toán',
  FAILED: 'Thất bại',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn',
  REFUNDED: 'Đã hoàn tiền',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  ACTIVE: 'Hoạt động',
  INACTIVE: 'Ngừng hoạt động',
  SUSPENDED: 'Tạm đình chỉ',
  ARCHIVED: 'Lưu trữ',
  LOCKED: 'Đã khóa',
  ON_LEAVE: 'Nghỉ phép',
};

export function translateStatusLabel(status: string): string {
  const upper = status.trim().toUpperCase();
  return STATUS_VI_MAP[upper] ?? status;
}

export function translatePaymentMethod(method: string): string {
  const upper = method.trim().toUpperCase();
  if (upper === 'CASH') return 'Tiền mặt';
  if (upper === 'BANK_TRANSFER') return 'Chuyển khoản';
  if (upper === 'VNPAY') return 'VNPay';
  return method;
}

export function StatusBadge({
  status,
  label,
  className = '',
}: {
  status: string;
  label?: string;
  className?: string;
}): React.JSX.Element {
  const tone = TONE_STYLES[resolveStatusTone(status)];
  const displayLabel = label ?? translateStatusLabel(status);
  return (
    <span
      className={`ch-badge ${className}`.trim()}
      data-status={status.toUpperCase()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 10px',
        borderRadius: '999px',
        fontSize: '12px',
        fontWeight: 600,
        letterSpacing: '0.01em',
        whiteSpace: 'nowrap',
        backgroundColor: tone.bg,
        color: tone.color,
        border: `1px solid ${tone.border}`,
      }}
    >
      {displayLabel}
    </span>
  );
}

export interface UiCardProps {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  subtle?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function UiCard({
  title,
  subtitle,
  action,
  subtle = false,
  children,
  className = '',
}: UiCardProps): React.JSX.Element {
  return (
    <section
      className={`ch-card ${className}`.trim()}
      style={{
        backgroundColor: subtle ? CLEANHOME_TOKENS.surfaceSubtle : CLEANHOME_TOKENS.surface,
        border: `1px solid ${subtle ? CLEANHOME_TOKENS.tintBorder : CLEANHOME_TOKENS.line}`,
        borderRadius: '14px',
        padding: '20px',
        boxShadow: '0 1px 2px rgba(23, 43, 77, 0.04)',
      }}
    >
      {title || subtitle || action ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '14px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            {title ? (
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: CLEANHOME_TOKENS.ink,
                }}
              >
                {title}
              </h2>
            ) : null}
            {subtitle ? (
              <p
                style={{
                  margin: '4px 0 0',
                  fontSize: '0.85rem',
                  color: CLEANHOME_TOKENS.muted,
                }}
              >
                {subtitle}
              </p>
            ) : null}
          </div>
          {action ? <div>{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function UiSkeleton({
  rows = 3,
  height = 18,
}: {
  rows?: number;
  height?: number;
}): React.JSX.Element {
  return (
    <div style={{ display: 'grid', gap: '10px' }} aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          style={{
            height: `${height}px`,
            borderRadius: '8px',
            backgroundColor: CLEANHOME_TOKENS.bgSecondary,
            width: idx === rows - 1 ? '68%' : '100%',
          }}
        />
      ))}
    </div>
  );
}

export function UiEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}): React.JSX.Element {
  return (
    <div
      style={{
        backgroundColor: CLEANHOME_TOKENS.surfaceSubtle,
        border: `1px dashed ${CLEANHOME_TOKENS.lineStrong}`,
        borderRadius: '14px',
        padding: '28px 20px',
        textAlign: 'center',
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: '1rem',
          fontWeight: 700,
          color: CLEANHOME_TOKENS.ink,
        }}
      >
        {title}
      </p>
      {description ? (
        <p
          style={{
            margin: '6px auto 0',
            maxWidth: '460px',
            fontSize: '0.875rem',
            color: CLEANHOME_TOKENS.muted,
            lineHeight: 1.55,
          }}
        >
          {description}
        </p>
      ) : null}
      {action ? <div style={{ marginTop: '14px' }}>{action}</div> : null}
    </div>
  );
}

/* ============================================================================
   Uiverse-inspired Shared Components (MIT License — adapted to CleanHome Light UI)
   ============================================================================ */

export interface UiButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  arrow?: boolean;
}

export function UiButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  arrow = false,
  disabled,
  className = '',
  children,
  ...rest
}: UiButtonProps): React.JSX.Element {
  const isDisabled = Boolean(disabled || loading);
  return (
    <button
      disabled={isDisabled}
      className={`ch-ui-btn ch-ui-btn-${variant} ch-ui-btn-${size} ${className}`.trim()}
      {...rest}
    >
      <span>{children}</span>
      {loading ? (
        <span className="ch-ui-btn-spinner" aria-hidden="true" />
      ) : arrow ? (
        <svg
          className="ch-ui-btn-arrow"
          viewBox="0 0 13 10"
          width="14"
          height="10"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M1,5 L11,5" />
          <polyline points="8 1 12 5 8 9" />
        </svg>
      ) : null}
    </button>
  );
}

export interface UiTooltipProps {
  content: string;
  children: React.ReactNode;
}

export function UiTooltip({ content, children }: UiTooltipProps): React.JSX.Element {
  return (
    <span className="ch-ui-tooltip-wrap">
      {children}
      <span role="tooltip" className="ch-ui-tooltip-bubble">
        {content}
      </span>
    </span>
  );
}

export interface UiToggleSwitchProps {
  checked: boolean;
  onChange: (nextChecked: boolean) => void;
  label?: string;
  disabled?: boolean;
  id?: string;
}

export function UiToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
  id,
}: UiToggleSwitchProps): React.JSX.Element {
  return (
    <label
      htmlFor={id}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`ch-ui-switch ${checked ? 'is-checked' : ''}`}
      >
        <span className="ch-ui-switch-thumb" />
      </button>
      {label ? (
        <span style={{ fontSize: '13.5px', fontWeight: 600, color: CLEANHOME_TOKENS.body }}>
          {label}
        </span>
      ) : null}
    </label>
  );
}

export function UiLoader({ label = 'Đang tải...' }: { label?: string }): React.JSX.Element {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        color: CLEANHOME_TOKENS.muted,
        fontSize: '14px',
        fontWeight: 500,
      }}
    >
      <span className="ch-ui-blocks" aria-hidden="true">
        <span className="ch-ui-block" />
        <span className="ch-ui-block" />
        <span className="ch-ui-block" />
        <span className="ch-ui-block" />
      </span>
      <span>{label}</span>
    </div>
  );
}

export interface UiSearchInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'onChange'
> {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}

export function UiSearchInput({
  value,
  onChange,
  onClear,
  placeholder = 'Tìm kiếm...',
  className = '',
  ...rest
}: UiSearchInputProps): React.JSX.Element {
  return (
    <div className={`ch-ui-search-wrap ${className}`.trim()}>
      <svg
        className="ch-ui-search-icon"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="ch-ui-search-input"
        {...rest}
      />
      {value && onClear ? (
        <button
          type="button"
          onClick={onClear}
          aria-label="Xóa tìm kiếm"
          className="ch-ui-search-clear"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}

export * from './components/ChButton.js';
export * from './components/ChCard.js';
export * from './components/ChInput.js';
export * from './components/ChLoader.js';
export * from './components/ChStatusBadge.js';
export * from './components/ChToggle.js';
export * from './components/ChTooltip.js';
export * from './components/primitives.js';
export * from './components/ChOverlay.js';
