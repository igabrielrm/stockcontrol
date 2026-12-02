import type { HTMLAttributes } from "react";

type ToastVariant = "success" | "error" | "info";

interface ToastProps extends HTMLAttributes<HTMLDivElement> {
  variant?: ToastVariant;
}

export function Toast({
  variant = "info",
  className = "",
  role,
  ...props
}: ToastProps) {
  return (
    <div
      className={`ui-toast ui-toast--${variant} ${className}`.trim()}
      role={role ?? (variant === "error" ? "alert" : "status")}
      aria-live={variant === "error" ? "assertive" : "polite"}
      {...props}
    />
  );
}
