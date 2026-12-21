import React from 'react';

export interface ChToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function ChToggle({
  checked,
  onChange,
  label,
  disabled = false,
}: ChToggleProps): React.JSX.Element {
  return (
    <label className="ch-toggle-wrap" style={{ opacity: disabled ? 0.55 : 1 }}>
      <span className="ch-toggle">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="ch-toggle__slider" aria-hidden="true" />
      </span>
      {label ? <span className="ch-toggle__label">{label}</span> : null}
    </label>
  );
}
