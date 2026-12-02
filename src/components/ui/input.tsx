import type { InputHTMLAttributes, ReactNode } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leading?: ReactNode;
}

export function Input({ label, error, id, leading, ...props }: InputProps) {
  const inputId = id ?? props.name;
  return (
    <div className="ui-field">
      {label && <label htmlFor={inputId}>{label}</label>}
      <div className="ui-input-wrap">
        {leading}
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error && inputId ? `${inputId}-error` : undefined}
          {...props}
        />
      </div>
      {error && (
        <span className="ui-field-error" id={inputId ? `${inputId}-error` : undefined}>
          {error}
        </span>
      )}
    </div>
  );
}
