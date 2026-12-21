import React from 'react';

export interface ChTooltipProps {
  content: string;
  placement?: 'top' | 'bottom';
  children: React.ReactNode;
}

export function ChTooltip({
  content,
  placement = 'top',
  children,
}: ChTooltipProps): React.JSX.Element {
  return (
    <span className="ch-tooltip">
      {children}
      <span role="tooltip" className={`ch-tooltip__bubble ch-tooltip__bubble--${placement}`}>
        {content}
      </span>
    </span>
  );
}
