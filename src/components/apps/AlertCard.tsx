import { Edit2, Trash2 } from "lucide-react";
import type { ActionDto } from "@/lib/dto/ActionDto";
import type { AlertDto } from "@/lib/dto/AlertDto";
import { actionLabel } from "@/lib/alertActions";
import Button from "@/components/ui/Button";
import styles from "./AlertCard.module.css";
import { SeverityBadge } from "@/components/ui/Badge";

interface AlertCardProps {
  alert: AlertDto;
  actions?: ActionDto[];
  onEdit?: (alert: AlertDto) => void;
  onDelete?: (alert: AlertDto) => void;
  disabled?: boolean;
}

export default function AlertCard({ alert, actions = [], onEdit, onDelete, disabled = false }: AlertCardProps) {
  const hasActions = onEdit || onDelete;

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <div className={styles.titleSection}>
          <h3>{alert.alert}</h3>
          <SeverityBadge severity={alert.severity} />
        </div>
        {hasActions && (
          <div className={styles.actions}>
            {onEdit && <Button variant="secondary" size="sm" iconOnly aria-label={`Editar la alerta ${alert.alert}`} onClick={() => onEdit(alert)} title="Editar alerta" disabled={disabled}><Edit2 size={16} /></Button>}
            {onDelete && <Button variant="dangerSubtle" size="sm" iconOnly aria-label={`Eliminar la alerta ${alert.alert}`} onClick={() => onDelete(alert)} title="Eliminar alerta" disabled={disabled}><Trash2 size={16} /></Button>}
          </div>
        )}
      </header>

      <div className={styles.content}>
        <div className={styles.field}>
          <span className={styles.label}>Expresión</span>
          <code className={styles.expression}>{alert.expr}</code>
        </div>
        <div className={styles.field}>
          <span className={styles.label}>Descripción</span>
          <p className={styles.description}>{alert.description || "Sin descripción"}</p>
        </div>
        <div className={styles.metaGrid}>
          <div><span className={styles.label}>Duración</span><strong>{typeof alert.for_time === "number" ? `${alert.for_time}s` : alert.for_time}</strong></div>
          {alert.firing_action && <div><span className={styles.label}>Activación</span><strong>{actionLabel(actions, alert.firing_action)}</strong></div>}
          {alert.resolved_action && <div><span className={styles.label}>Resolución</span><strong>{actionLabel(actions, alert.resolved_action)}</strong></div>}
          {alert.overrides_global_alert && <div><span className={styles.label}>Reemplaza alerta global</span><strong>{alert.overrides_global_alert}</strong></div>}
        </div>
      </div>
    </article>
  );
}
