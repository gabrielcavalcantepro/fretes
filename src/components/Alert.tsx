import type { ReactNode } from "react";
import "./Alert.css";

interface AlertProps {
  kind?: "error" | "warning";
  children: ReactNode;
  onDismiss?: () => void;
}

export function Alert({ kind = "error", children, onDismiss }: AlertProps) {
  return (
    <div className={`alert alert--${kind}`} role="alert">
      <span>{children}</span>
      {onDismiss && (
        <button type="button" className="alert__dismiss" onClick={onDismiss} aria-label="Fechar aviso">
          ×
        </button>
      )}
    </div>
  );
}
