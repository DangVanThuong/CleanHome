'use client';

import React, { useEffect, useId } from 'react';

export interface ChModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: string;
  size?: 'sm' | 'md' | 'lg';
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function ChModal({
  open,
  onClose,
  title,
  subtitle,
  badge,
  size = 'md',
  footer,
  children,
}: ChModalProps): React.JSX.Element | null {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ch-overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`ch-overlay-modal ch-overlay-modal--${size}`}>
        <div className="ch-overlay-head">
          <div>
            {badge ? <span className="ch-overlay-badge">{badge}</span> : null}
            <h2 id={titleId} className="ch-overlay-title">
              {title}
            </h2>
            {subtitle ? <p className="ch-overlay-subtitle">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className="ch-overlay-close"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
          >
            ×
          </button>
        </div>
        <div className="ch-overlay-body">{children}</div>
        {footer ? <div className="ch-overlay-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export interface ChSideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: string;
  width?: 'md' | 'lg';
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function ChSideDrawer({
  open,
  onClose,
  title,
  subtitle,
  badge,
  width = 'md',
  footer,
  children,
}: ChSideDrawerProps): React.JSX.Element | null {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ch-overlay-backdrop ch-overlay-backdrop--drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className={`ch-overlay-drawer ch-overlay-drawer--${width}`}>
        <div className="ch-overlay-head">
          <div>
            {badge ? <span className="ch-overlay-badge">{badge}</span> : null}
            <h2 id={titleId} className="ch-overlay-title">
              {title}
            </h2>
            {subtitle ? <p className="ch-overlay-subtitle">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className="ch-overlay-close"
            onClick={onClose}
            aria-label="Đóng ngăn chi tiết"
          >
            ×
          </button>
        </div>
        <div className="ch-overlay-body">{children}</div>
        {footer ? <div className="ch-overlay-foot">{footer}</div> : null}
      </aside>
    </div>
  );
}

export interface ChConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  badge?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  children?: React.ReactNode;
}

export function ChConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  badge = 'Xác nhận thao tác',
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy bỏ',
  danger = false,
  loading = false,
  children,
}: ChConfirmDialogProps): React.JSX.Element | null {
  return (
    <ChModal
      open={open}
      onClose={loading ? () => undefined : onClose}
      title={title}
      badge={badge}
      size="sm"
      footer={
        <>
          <button
            type="button"
            className="ch-overlay-btn ch-overlay-btn--ghost"
            onClick={onClose}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`ch-overlay-btn ${danger ? 'ch-overlay-btn--danger' : 'ch-overlay-btn--primary'}`}
            onClick={() => void onConfirm()}
            disabled={loading}
          >
            {loading ? 'Đang xử lý...' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="ch-overlay-desc">{description}</p>
      {children}
    </ChModal>
  );
}
