import type { ButtonHTMLAttributes } from "react";
import { LoaderCircle } from "lucide-react";
import styles from "./Button.module.css";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "dangerSubtle";
  size?: "sm" | "md" | "lg";
  /** Deshabilita el botón y reemplaza su icono por el de carga. */
  loading?: boolean;
} & ({ iconOnly?: false } | { iconOnly: true; "aria-label": string });

/** Botón de acción. `className` es solo para ubicarlo: el aspecto sale de `variant` y `size`. */
export default function Button({
  variant = "primary", size = "md", loading = false, iconOnly = false, disabled, className = "", type = "button", children, ...props
}: ButtonProps) {
  const classes = [styles.button, styles[variant], styles[size], iconOnly && styles.iconOnly, className].filter(Boolean).join(" ");
  return (
    <button {...props} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined}>
      {loading && <LoaderCircle className={styles.spinner} size={16} aria-hidden="true" />}
      {children}
    </button>
  );
}
