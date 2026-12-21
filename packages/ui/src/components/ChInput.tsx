import React, { useId } from 'react';

export interface ChInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
}

export function ChInput({
  label,
  error,
  hint,
  helperText,
  leftIcon,
  required,
  id,
  className = '',
  ...rest
}: ChInputProps): React.JSX.Element {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;
  const resolvedHint = hint ?? helperText;

  return (
    <div className="ch-field">
      <label className="ch-field__label" htmlFor={inputId}>
        {label}
        {required ? (
          <span className="ch-field__req" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <div className="ch-field__control">
        {leftIcon ? <span className="ch-field__icon">{leftIcon}</span> : null}
        <input
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error || resolvedHint ? msgId : undefined}
          className={[
            'ch-input',
            leftIcon ? 'ch-input--with-icon' : '',
            error ? 'ch-input--error' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...rest}
        />
      </div>
      {error ? (
        <span id={msgId} className="ch-field__error" role="alert">
          {error}
        </span>
      ) : resolvedHint ? (
        <span id={msgId} className="ch-field__hint">
          {resolvedHint}
        </span>
      ) : null}
    </div>
  );
}
