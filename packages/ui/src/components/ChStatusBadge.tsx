import React from 'react';

export type ChBadgeTone = 'neutral' | 'info' | 'success' | 'warn' | 'danger';

export interface ChStatusBadgeProps {
  tone?: ChBadgeTone;
  label: string;
  dot?: boolean;
}

export function ChStatusBadge({
  tone = 'info',
  label,
  dot = true,
}: ChStatusBadgeProps): React.JSX.Element {
  return (
    <span className={`ch-badge ch-badge--${tone} ${dot ? 'ch-badge--dot' : ''}`.trim()}>
      {label}
    </span>
  );
}
