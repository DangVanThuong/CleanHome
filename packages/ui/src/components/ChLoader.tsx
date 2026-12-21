import React from 'react';

export interface ChLoaderProps {
  size?: 'sm' | 'md' | 'lg' | 16 | 24 | 36;
  inverted?: boolean;
  label?: string;
}

export function ChLoader({
  size = 'md',
  inverted = false,
  label = 'Đang tải...',
}: ChLoaderProps): React.JSX.Element {
  const sizeClass =
    size === 'sm' || size === 16
      ? 'ch-spinner--sm'
      : size === 'lg' || size === 36
        ? 'ch-spinner--lg'
        : '';

  const cls = ['ch-spinner', sizeClass, inverted ? 'ch-spinner--inverted' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <span className={cls} role="status" aria-label={label}>
      {Array.from({ length: 10 }).map((_, i) => (
        <span key={i} />
      ))}
    </span>
  );
}
