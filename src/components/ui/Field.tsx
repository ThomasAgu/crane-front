import { useId, type ReactNode } from "react";
import styles from "./Field.module.css";

/** Aspecto común de inputs, selects y textareas, para los que no usan `Field`. */
export const controlClass = styles.control;

export interface FieldControl {
  id: string;
  className: string;
  "aria-invalid": boolean;
  "aria-required": boolean | undefined;
  "aria-describedby": string | undefined;
}

interface FieldProps {
  label: string;
  id?: string;
  /** Reemplaza a la ayuda mientras haya un error. */
  error?: string | null;
  hint?: ReactNode;
  required?: boolean;
  /** Botón junto a la etiqueta, por ejemplo para mostrar ejemplos. */
  action?: ReactNode;
  /** Recibe lo que hay que pasarle al input, select o textarea. */
  children: (control: FieldControl) => ReactNode;
}

/** Etiqueta, campo, ayuda y error, vinculados para lectores de pantalla. */
export default function Field({ label, id, error, hint, required = false, action, children }: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const messageId = `${controlId}-message`;

  return (
    <div className={styles.field}>
      <div className={styles.heading}>
        <label htmlFor={controlId}>
          {label}
          {required && <span className={styles.required} aria-hidden="true"> *</span>}
        </label>
        {action}
      </div>
      {children({
        id: controlId,
        className: styles.control,
        "aria-invalid": Boolean(error),
        "aria-required": required || undefined,
        "aria-describedby": error || hint ? messageId : undefined,
      })}
      {error
        ? <p id={messageId} className={styles.error} role="alert">{error}</p>
        : hint && <p id={messageId} className={styles.hint}>{hint}</p>}
    </div>
  );
}
