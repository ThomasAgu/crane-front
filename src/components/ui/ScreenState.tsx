"use client";

import { useState, type ReactNode } from "react";
import { AlertTriangle, LoaderCircle } from "lucide-react";
import Button from "./Button";
import styles from "./ScreenState.module.css";
import Skeleton, { type SkeletonShape } from "./Skeleton";

interface LoadingStateProps {
  label: string;
  /** Silueta del contenido que se espera. Sin ella se muestra un círculo, para espacios chicos. */
  shape?: SkeletonShape;
}

export function LoadingState({ label, shape }: LoadingStateProps) {
  if (shape) {
    return (
      <div role="status">
        <span className="sr-only">{label}</span>
        <Skeleton shape={shape} />
      </div>
    );
  }

  return (
    <div className={styles.state} role="status">
      <LoaderCircle className={styles.spinner} size={28} aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  /** Botones para salir del estado vacío. */
  children?: ReactNode;
}

export function EmptyState({ title, description, icon, children }: EmptyStateProps) {
  return (
    <div className={styles.state}>
      {icon && <span className={styles.icon} aria-hidden="true">{icon}</span>}
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title: string;
  /** Lo que respondió la API. */
  detail?: string | null;
  onRetry?: () => unknown;
  children?: ReactNode;
}

/** Se usa cuando no hay datos para mostrar: nunca reemplazarlo por un estado vacío. */
export function ErrorState({ title, detail, onRetry, children }: ErrorStateProps) {
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    setRetrying(true);
    try {
      await onRetry?.();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className={styles.state} role="alert">
      <span className={`${styles.icon} ${styles.errorIcon}`} aria-hidden="true"><AlertTriangle size={24} /></span>
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
      {(onRetry || children) && (
        <div className={styles.actions}>
          {onRetry && <Button size="sm" loading={retrying} onClick={() => void retry()}>Reintentar</Button>}
          {children}
        </div>
      )}
    </div>
  );
}
