import type { ReactNode, SelectHTMLAttributes } from "react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  children: ReactNode;
}

export function Select({ label, error, id, children, ...props }: SelectProps) {
  const selectId = id ?? props.name;
  return (
    <div className="ui-field">
      {label && <label htmlFor={selectId}>{label}</label>}
      <select
        id={selectId}
        aria-invalid={Boolean(error)}
        aria-describedby={error && selectId ? `${selectId}-error` : undefined}
        {...props}
      >
        {children}
      </select>
      {error && (
        <span className="ui-field-error" id={selectId ? `${selectId}-error` : undefined}>
          {error}
        </span>
      )}
    </div>
  );
}
