import { useState } from "react";
import { Activity, AlertTriangle, Check, CheckCircle2, Clock3, Copy, Server, XCircle } from "lucide-react";
import type { ScenarioReportDto } from "@/lib/dto/ScenarioDto";
import styles from "./ScenarioPanel.module.css";

function displayLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function formatEventTimestamp(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function MetricValue({ value }: { value: unknown }) {
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className={styles.muted}>Sin datos</span>;
    return (
      <ul className={styles.metricList}>
        {value.map((item, index) => (
          <li key={index}><MetricValue value={item} /></li>
        ))}
      </ul>
    );
  }

  if (value && typeof value === "object") {
    return (
      <dl className={styles.nestedMetrics}>
        {Object.entries(value as Record<string, unknown>).map(([key, item]) => (
          <div key={key}>
            <dt>{displayLabel(key)}</dt>
            <dd><MetricValue value={item} /></dd>
          </div>
        ))}
      </dl>
    );
  }

  return <span>{displayValue(value)}</span>;
}

export default function ScenarioReport({ report }: { report: ScenarioReportDto }) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copying" | "copied" | "error">("idle");
  const verdictClass = report.verdict.result.toLowerCase();
  const VerdictIcon = verdictClass === "passed"
    ? CheckCircle2
    : verdictClass === "failed"
      ? XCircle
      : AlertTriangle;
  const reasons = report.verdict.reasons.filter(
    (reason) => !report.execution.error || !reason.includes(report.execution.error)
  );
  const generatedAt = new Date(report.metadata.generated_at);

  const copyReport = async () => {
    setCopyStatus("copying");
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      setCopyStatus("copied");
    } catch (error) {
      console.error("Error copying scenario report:", error);
      setCopyStatus("error");
    }
  };

  return (
    <section className={styles.report} aria-live="polite">
      <header className={styles.reportHeader}>
        <div>
          <p className={styles.eyebrow}>Reporte de ejecución</p>
          <h2>{report.metadata.scenario_name}</h2>
        </div>
        <div className={styles.reportActions}>
          <span className={styles.reportDate}>
            <Clock3 size={15} aria-hidden="true" />
            {Number.isNaN(generatedAt.getTime()) ? "Fecha no disponible" : generatedAt.toLocaleString()}
          </span>
          <button
            type="button"
            className={styles.copyButton}
            onClick={() => void copyReport()}
            disabled={copyStatus === "copying"}
          >
            {copyStatus === "copied"
              ? <Check size={16} aria-hidden="true" />
              : <Copy size={16} aria-hidden="true" />}
            {copyStatus === "copying" ? "Copiando…" : copyStatus === "copied" ? "Copiado" : "Copiar JSON"}
          </button>
        </div>
      </header>
      {copyStatus === "error" && (
        <p className={styles.copyFeedback} role="alert">
          No se pudo copiar el reporte. Revisa los permisos del portapapeles del navegador e inténtalo de nuevo.
        </p>
      )}

    <div className={`${styles.verdict} ${styles[verdictClass] ?? ""}`}>
      <div className={styles.verdictIcon}><VerdictIcon aria-hidden="true" size={21} /></div>
      <div className={styles.verdictContent}>
        <p className={styles.eyebrow}>Veredicto</p>
        <h3>{report.verdict.result}</h3>
        {reasons.length > 0 && (
          <ul>{reasons.map((reason, index) => <li key={`${reason}-${index}`}>{reason}</li>)}</ul>
        )}
        </div>
      </div>

      <section className={styles.reportSection}>
        <div className={styles.sectionHeading}>
          <Activity aria-hidden="true" size={18} />
          <h3>Detalles de ejecución</h3>
        </div>
        <dl className={styles.summaryGrid}>
        <div><dt>Aplicación</dt><dd><Server size={14} aria-hidden="true" />{report.metadata.app_name}</dd></div>
        <div><dt>Categoría</dt><dd><span className={`${styles.category} ${report.metadata.scenario_category === "chaos" ? styles.chaos : styles.stress}`}>{report.metadata.scenario_category === "chaos" ? "Caos" : "Carga"}</span></dd></div>
        <div><dt>Duración</dt><dd>{report.execution.duration_seconds} s</dd></div>
        <div className={styles.hostItem}><dt>Host</dt><dd>{report.metadata.app_host || "—"}</dd></div>
        </dl>
      {report.execution.error && (
        <details className={styles.executionError}>
          <summary><XCircle size={16} aria-hidden="true" /> Error de ejecución <span>Ver detalle</span></summary>
          <pre>{report.execution.error}</pre>
        </details>
      )}
      </section>

    <div className={styles.reportColumns}>
      <section className={styles.reportSection}>
        <div className={styles.sectionHeading}>
          <Activity aria-hidden="true" size={18} />
          <h3>Línea de tiempo</h3>
          <span className={styles.sectionCount}>{report.execution.events.length}</span>
        </div>
        {report.execution.events.length ? (
          <ol className={styles.events}>
            {report.execution.events.map((event, index) => (
              <li key={`${event.ts}-${index}`}>
                <time>{formatEventTimestamp(event.ts)}</time>
                <span>{event.msg}</span>
              </li>
            ))}
          </ol>
        ) : <p className={styles.muted}>El escenario no devolvió eventos.</p>}
      </section>

      <section className={styles.reportSection}>
        <div className={styles.sectionHeading}>
          <AlertTriangle aria-hidden="true" size={18} />
          <h3>Alertas capturadas</h3>
        </div>
        <dl className={styles.alertSummary}>
          <div><dt>Total</dt><dd>{report.alert_summary.total_captured}</dd></div>
          <div><dt>Activas</dt><dd>{report.alert_summary.total_firing}</dd></div>
          <div><dt>Resueltas</dt><dd>{report.alert_summary.total_resolved}</dd></div>
        </dl>
        {report.alert_summary.unique_alert_names.length > 0 && (
          <p className={styles.alertNames}>
            Alertas únicas: {report.alert_summary.unique_alert_names.join(", ")}
          </p>
        )}
        {report.alert_summary.alerts.length > 0 ? (
          <ul className={styles.alertList}>
            {report.alert_summary.alerts.map((alert, index) => {
              const name = displayValue(alert.alert_name ?? alert.name ?? alert.alert ?? `Alerta ${index + 1}`);
              const status = displayValue(alert.status);
              const summary = alert.summary ?? alert.description
                ?? (alert.annotations as Record<string, unknown> | undefined)?.summary;
              return (
                <li key={`${name}-${index}`}>
                  <div className={styles.alertTitle}>
                    <strong>{name}</strong>
                    {status !== "—" && <span className={styles.alertStatus}>{status}</span>}
                  </div>
                  {summary !== undefined && <p>{displayValue(summary)}</p>}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className={styles.emptyAlerts}>No se capturaron alertas durante la ejecución.</p>
        )}
      </section>
    </div>

      {report.stress_metrics && (
        <section className={styles.reportSection}>
        <div className={styles.sectionHeading}>
          <Activity aria-hidden="true" size={18} />
          <h3>Métricas de carga</h3>
        </div>
          <dl className={styles.metricsGrid}>
            {Object.entries(report.stress_metrics).map(([key, value]) => (
              <div key={key}>
                <dt>{displayLabel(key)}</dt>
                <dd><MetricValue value={value} /></dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </section>
  );
}
