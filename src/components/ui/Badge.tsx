import type { ReactNode } from "react";
import styles from "./Badge.module.css";

export type BadgeTone = "neutral" | "info" | "accent" | "success" | "warning" | "danger";

interface BadgeProps {
  tone?: BadgeTone;
  /** Punto de color, para estados que cambian. */
  dot?: boolean;
  className?: string;
  title?: string;
  children: ReactNode;
}

/** Etiqueta corta de estado o tipo. El texto siempre dice lo mismo que el color. */
export default function Badge({ tone = "neutral", dot = false, className = "", title, children }: BadgeProps) {
  return (
    <span className={`${styles.badge} ${styles[tone]} ${className}`} title={title}>
      {dot && <span className={styles.dot} aria-hidden="true" />}
      {children}
    </span>
  );
}

export const ActiveBadge = ({ active, isolated = false }: { active: boolean; isolated?: boolean }) => (
  isolated
    ? <Badge tone="warning" dot title="Sigue en marcha, pero sin red. Reconectala para que vuelva a responder.">Aislada</Badge>
    : <Badge tone={active ? "success" : "neutral"} dot>{active ? "Activo" : "Inactivo"}</Badge>
);

const PUBLICATION: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pendiente", tone: "warning" },
  approved: { label: "Publicado", tone: "success" },
  rejected: { label: "Rechazado", tone: "danger" },
};

/** Estado de una publicación en el repositorio. */
export function PublicationBadge({ state }: { state?: string | null }) {
  const { label, tone } = PUBLICATION[state ?? ""] ?? { label: "No publicado", tone: "neutral" };
  return <Badge tone={tone}>{label}</Badge>;
}

const SEVERITY: Record<string, { label: string; tone: BadgeTone }> = {
  critical: { label: "Crítica", tone: "danger" },
  warning: { label: "Advertencia", tone: "warning" },
  info: { label: "Informativa", tone: "info" },
};

export const getSeverityLabel = (severity: string) => SEVERITY[severity]?.label ?? severity;

export const SeverityBadge = ({ severity }: { severity: string }) => (
  <Badge tone={SEVERITY[severity]?.tone}>{getSeverityLabel(severity)}</Badge>
);
