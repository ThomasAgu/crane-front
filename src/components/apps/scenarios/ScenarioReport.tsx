import { useState, type Ref } from "react";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Copy, XCircle } from "lucide-react";
import type { ScenarioAlertDto, ScenarioReportDto, StressMetricsDto } from "@/lib/dto/ScenarioDto";
import { CATEGORY_LABELS } from "./scenarioCatalog";
import { formatNumber } from "./scenarioParameters";
import styles from "./ScenarioPanel.module.css";

const VERDICTS: Record<string, { label: string; Icon: typeof XCircle; className: string }> = {
  PASSED: { label: "Aprobado", Icon: CheckCircle2, className: styles.passed },
  DEGRADED: { label: "Degradado", Icon: AlertTriangle, className: styles.degraded },
  FAILED: { label: "Falló", Icon: XCircle, className: styles.failed },
};
const SEVERITIES: Record<string, string> = { critical: "Crítica", warning: "Advertencia", info: "Informativa" };

/** Los mismos límites que usa ReportGenerator en la API para el veredicto. */
const LIMITS = { errorRate: 5, p95: 2000, max: 10000 };

const formatMs = (value: number) => `${formatNumber(value)} ms`;

function formatTime(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleTimeString("es-AR", { hour12: false });
}

/** La API informa cada cambio de estado; se conserva el último de cada alerta. */
function getLatestAlerts(alerts: ScenarioAlertDto[]): ScenarioAlertDto[] {
  const latest = new Map<string, ScenarioAlertDto>();
  for (const alert of alerts) {
    const key = alert.fingerprint || `${alert.name}:${JSON.stringify(alert.labels ?? {})}`;
    const current = latest.get(key);
    const difference = (alert.captured_at ?? 0) - (current?.captured_at ?? 0);
    if (!current || difference > 0 || (difference === 0 && alert.status === "resolved")) latest.set(key, alert);
  }
  return [...latest.values()];
}

function StressMetrics({ metrics }: { metrics: StressMetricsDto }) {
  const highlights = [
    {
      label: "Pedidos con error", value: `${formatNumber(metrics.error_rate_pct)} %`,
      detail: `Límite: ${LIMITS.errorRate} %`, exceeded: metrics.error_rate_pct > LIMITS.errorRate,
    },
    {
      label: "Respuesta P95", value: formatMs(metrics.p95_response_time_ms),
      detail: `Límite: ${formatMs(LIMITS.p95)}`, exceeded: metrics.p95_response_time_ms > LIMITS.p95,
    },
    { label: "Pedidos por segundo", value: formatNumber(metrics.requests_per_second) },
    {
      label: "Pedidos totales", value: formatNumber(metrics.total_requests),
      detail: `${formatNumber(metrics.failed_requests)} con error`,
    },
  ];

  return (
    <section className={styles.reportSection}>
      <h3>Resultado de la carga</h3>
      <dl className={styles.highlights}>
        {highlights.map(({ label, value, detail, exceeded }) => (
          <div key={label} className={exceeded ? styles.exceeded : undefined}>
            <dt>{label}</dt>
            <dd>{value}</dd>
            {detail && <dd className={styles.hint}>{exceeded ? `Superado. ${detail}` : detail}</dd>}
          </div>
        ))}
      </dl>
      <dl className={styles.facts}>
        <div><dt>Respuesta promedio</dt><dd>{formatMs(metrics.avg_response_time_ms)}</dd></div>
        <div><dt>Respuesta P99</dt><dd>{formatMs(metrics.p99_response_time_ms)}</dd></div>
        <div className={metrics.max_response_time_ms > LIMITS.max ? styles.exceeded : undefined}>
          <dt>Respuesta máxima</dt><dd>{formatMs(metrics.max_response_time_ms)}</dd>
        </div>
      </dl>
      {metrics.per_endpoint_stats.length > 0 && (
        <div className={styles.tableScroll} role="region" aria-label="Resultado por ruta" tabIndex={0}>
          <table className={styles.table}>
            <thead><tr><th scope="col">Ruta</th><th scope="col">Pedidos</th><th scope="col">Con error</th><th scope="col">Promedio</th><th scope="col">P95</th></tr></thead>
            <tbody>
              {metrics.per_endpoint_stats.map((item, index) => (
                <tr key={`${item.endpoint}-${index}`}>
                  <th scope="row">{item.endpoint}</th>
                  <td>{formatNumber(item.requests)}</td>
                  <td>{formatNumber(item.failures)}</td>
                  <td>{formatMs(item.avg_ms)}</td>
                  <td>{formatMs(item.p95_ms)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

interface ScenarioReportProps {
  report: ScenarioReportDto;
  title: string;
  onReset: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}

export default function ScenarioReport({ report, title, onReset, headingRef }: ScenarioReportProps) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const { metadata, execution, alert_summary: alertSummary, stress_metrics: metrics } = report;
  const verdict = VERDICTS[report.verdict.result] ?? { label: report.verdict.result, Icon: AlertTriangle, className: styles.degraded };
  const reasons = report.verdict.reasons.filter((reason) => !execution.error || !reason.includes(execution.error));
  const alerts = getLatestAlerts(alertSummary.alerts);
  const expectedAlerts = alertSummary.reporter_wait?.expected_alert_names ?? [];
  const generatedAt = new Date(metadata.generated_at);

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      setCopyStatus("copied");
    } catch (error) {
      console.error("Error copying scenario report:", error);
      setCopyStatus("error");
    }
  };

  return (
    <section className={styles.report}>
      <header className={styles.reportHeader}>
        <h2 ref={headingRef} tabIndex={-1}>Reporte: {title}</h2>
        <button type="button" className={styles.secondaryButton} onClick={onReset}>
          <ArrowLeft size={16} aria-hidden="true" /> Volver a configurar
        </button>
      </header>

      <div className={`${styles.verdict} ${verdict.className}`}>
        <verdict.Icon aria-hidden="true" size={26} />
        <div>
          <h3>{verdict.label}</h3>
          {reasons.length > 0 && <ul>{reasons.map((reason, index) => <li key={`${reason}-${index}`}>{reason}</li>)}</ul>}
          {execution.error && (
            <details>
              <summary>Ver el error de ejecución</summary>
              <pre>{execution.error}</pre>
            </details>
          )}
        </div>
      </div>

      {metrics && <StressMetrics metrics={metrics} />}

      <div className={styles.reportColumns}>
        <section className={styles.reportSection}>
          <h3>Línea de tiempo</h3>
          {execution.events.length ? (
            <ol className={styles.events}>
              {execution.events.map((event, index) => (
                <li key={`${event.ts}-${index}`}><time>{formatTime(event.ts)}</time><span>{event.msg}</span></li>
              ))}
            </ol>
          ) : <p className={styles.hint}>El escenario no registró eventos.</p>}
        </section>

        <section className={styles.reportSection}>
          <h3>Alertas</h3>
          {alerts.length ? (
            <ul className={styles.alerts}>
              {alerts.map((alert, index) => {
                const resolved = alert.status === "resolved";
                const description = alert.annotations?.summary || alert.annotations?.description;
                const details = [
                  alert.severity && (SEVERITIES[alert.severity] ?? alert.severity),
                  expectedAlerts.includes(alert.name) && "Esperada en esta prueba",
                ].filter(Boolean).join(" · ");
                return (
                  <li key={`${alert.name}-${index}`}>
                    <div>
                      <strong>{alert.name}</strong>
                      <span className={`${styles.tag} ${resolved ? styles.passed : styles.degraded}`}>{resolved ? "Resuelta" : "Activa"}</span>
                    </div>
                    {description && <p>{description}</p>}
                    {details && <p className={styles.hint}>{details}</p>}
                  </li>
                );
              })}
            </ul>
          ) : <p className={styles.hint}>No hubo alertas durante la prueba.</p>}
        </section>
      </div>

      <footer className={styles.reportFooter}>
        <dl className={styles.facts}>
          <div><dt>Tipo</dt><dd>{CATEGORY_LABELS[metadata.scenario_category]}</dd></div>
          <div><dt>Duración real</dt><dd>{formatNumber(execution.duration_seconds)} s</dd></div>
          <div><dt>Destino</dt><dd>{metadata.app_host || "—"}</dd></div>
          <div><dt>Fecha</dt><dd>{Number.isNaN(generatedAt.getTime()) ? "—" : generatedAt.toLocaleString("es-AR", { hour12: false })}</dd></div>
        </dl>
        <button type="button" className={styles.secondaryButton} onClick={() => void copyReport()}>
          {copyStatus === "copied" ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {copyStatus === "copied" ? "Copiado" : "Copiar JSON"}
        </button>
        {copyStatus === "error" && (
          <p className={styles.fieldError} role="alert">No se pudo copiar. Revisá el permiso del portapapeles en el navegador.</p>
        )}
      </footer>
    </section>
  );
}
