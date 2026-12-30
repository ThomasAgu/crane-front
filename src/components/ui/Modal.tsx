"use client";

import { useId, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import Button from "./Button";
import styles from "./Modal.module.css";

interface ModalProps {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /** Sin `onClose` la ventana no se puede cerrar. */
  onClose?: () => void;
  /** Impide cerrarla mientras se guarda. */
  busy?: boolean;
  /** También se cierra al tocar afuera; no usar en formularios, porque se pierde lo escrito. */
  closeOnBackdrop?: boolean;
  /** Oculta el encabezado: `title` queda solo para lectores de pantalla. */
  hideHeader?: boolean;
  children?: ReactNode;
}

/** Ventana emergente sobre `<dialog>`: el navegador la muestra encima de todo y retiene el foco. */
export default function Modal({
  title, description, icon, size = "md", onClose, busy = false, closeOnBackdrop = false, hideHeader = false, children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    bodyRef.current?.querySelector<HTMLElement>("input:enabled, select:enabled, textarea:enabled, button:enabled")?.focus();
    return () => dialog?.close();
  }, []);

  const close = () => {
    if (!busy) onClose?.();
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    if (event.defaultPrevented) return;
    event.preventDefault();
    close();
  };
  const handleMouseDown = (event: MouseEvent) => {
    if (closeOnBackdrop && event.target === event.currentTarget) close();
  };

  return (
    <dialog
      ref={dialogRef}
      className={`${styles.modal} ${styles[size]}`}
      aria-label={hideHeader ? title : undefined}
      aria-labelledby={hideHeader ? undefined : `${id}-title`}
      aria-describedby={!hideHeader && description ? `${id}-description` : undefined}
      onKeyDown={handleKeyDown}
      onMouseDown={handleMouseDown}
      onClick={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className={styles.panel}>
        {!hideHeader && (
          <header className={styles.header}>
            {icon && <span className={styles.icon} aria-hidden="true">{icon}</span>}
            <div className={styles.heading}>
              <h2 id={`${id}-title`}>{title}</h2>
              {description && <p id={`${id}-description`}>{description}</p>}
            </div>
            {onClose && (
              <Button variant="ghost" size="sm" iconOnly aria-label="Cerrar" onClick={close} disabled={busy}>
                <X size={20} aria-hidden="true" />
              </Button>
            )}
          </header>
        )}
        <div ref={bodyRef} className={styles.body}>{children}</div>
      </div>
    </dialog>
  );
}

/** Botones al pie: quedan a la vista aunque el contenido sea largo. */
export function ModalActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>;
}
