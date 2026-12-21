import React from 'react';
import { ChLoader } from './ChLoader.js';

export interface ChButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
}

export function ChButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...rest
}: ChButtonProps): React.JSX.Element {
  const classes = [
    'ch-btn',
    `ch-btn--${variant}`,
    size === 'sm' ? 'ch-btn--sm' : size === 'lg' ? 'ch-btn--lg' : '',
    fullWidth ? 'ch-btn--full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      disabled={Boolean(disabled || loading)}
      aria-busy={loading}
      {...rest}
    >
      {loading ? (
        <ChLoader size="sm" inverted={variant === 'primary' || variant === 'danger'} />
      ) : null}
      <span>{children}</span>
    </button>
  );
}
