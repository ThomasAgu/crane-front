"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Activity, AlertTriangle, Check, CheckCircle2, Clock3, Copy, LoaderCircle, Play, Server, XCircle } from "lucide-react";
import { ScenarioService } from "@/lib/api/scenarioService";
import type { AppDto } from "@/lib/dto/AppDto";
import type { ScenarioDto, ScenarioExecutionRequestDto, ScenarioReportDto } from "@/lib/dto/ScenarioDto";
import styles from "./ScenarioPanel.module.css";

type ParameterDefinition = {
  key: string;
  label: string;
  min?: number;
  max?: number;
  step?: number | "any";
  optional?: boolean;
  kind?: "text" | "dependency";
  placeholder?: string;
};

const PARAMETER_DEFINITIONS: Record<string, ParameterDefinition[]> = {
  induce_latency: [{ key: "latency_ms", label: "Latencia (ms)", min: 1, max: 2000 }],
  packet_loss: [{ key: "loss_pct", label: "Pérdida de paquetes (%)", min: 0, max: 50, step: "any" }],
  bandwidth_limit: [{ key: "rate_kbps", label: "Ancho de banda (kbps)", min: 64, max: 100000 }],
  cpu_stress: [{ key: "workers", label: "Workers", min: 1, max: 4 }],
  memory_stress: [{ key: "vm_bytes", label: "Memoria (M)", kind: "text", placeholder: "256M" }],
  restart_loop: [{ key: "restarts", label: "Reinicios", min: 1, max: 5 }],
  dependency_latency: [
    { key: "dependency_name", label: "Servicio dependiente", kind: "dependency" },
    { key: "latency_ms", label: "Latencia (ms)", min: 1, max: 2000, optional: true },
  ],
  linear_load: [
    { key: "max_users", label: "Usuarios máximos", min: 1, max: 50 },
    { key: "spawn_rate", label: "Usuarios por segundo", min: 0.1, max: 10, step: 0.1, optional: true },
  ],
  spike: [
    { key: "peak_users", label: "Usuarios pico", min: 1, max: 50 },
    { key: "spawn_rate", label: "Usuarios por segundo", min: 0.1, max: 10, step: 0.1, optional: true },
  ],
  soak: [{ key: "users", label: "Usuarios", min: 1, max: 50 }],
  cpu_bound: [
    { key: "users", label: "Usuarios", min: 1, max: 50 },
    { key: "endpoint", label: "Endpoint (opcional)", kind: "text", placeholder: "/ruta", optional: true },
  ],
  io_bound: [
    { key: "users", label: "Usuarios", min: 1, max: 50 },
    { key: "endpoint", label: "Endpoint (opcional)", kind: "text", placeholder: "/ruta", optional: true },
  ],
  large_payload: [
    { key: "users", label: "Usuarios", min: 1, max: 50 },
    { key: "payload_kb", label: "Tamaño del payload (KB)", min: 1, max: 256 },
  ],
  spike_plateau: [
    { key: "peak_users", label: "Usuarios pico", min: 1, max: 50 },
    { key: "plateau_users", label: "Usuarios en meseta", min: 1, max: 50 },
  ],
  mixed: [
    { key: "min_users", label: "Usuarios mínimos", min: 1, max: 50 },
    { key: "max_users", label: "Usuarios máximos", min: 1, max: 50 },
    { key: "steps", label: "Etapas", min: 1, max: 5 },
  ],
};

function isValidEndpoint(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !/\s/.test(value);
}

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

function formatNumber(value: number): string {
  return value.toLocaleString("es", { maximumFractionDigits: 2 });
}

function validateNumber(
  value: string,
  label: string,
  min: number,
  max: number,
  step: number | "any" = 1,
  optional = false
): string | undefined {
  if (!value.trim()) return optional ? undefined : `${label}: este campo es obligatorio.`;

  const parsedValue = Number(value);
  if (!Number.isFinite(parsedValue)) return `${label}: ingresa un número válido.`;
  if (parsedValue < min) return `${label}: el valor mínimo es ${formatNumber(min)}.`;
  if (parsedValue > max) return `${label}: el valor máximo es ${formatNumber(max)}.`;

  if (step !== "any") {
    const increment = typeof step === "number" ? step : 1;
    const incrementsFromMin = (parsedValue - min) / increment;
    if (Math.abs(incrementsFromMin - Math.round(incrementsFromMin)) > 1e-8) {
      return `${label}: usa incrementos de ${formatNumber(increment)} (por ejemplo, ${formatNumber(min)} o ${formatNumber(min + increment)}).`;
    }
  }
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

function ScenarioReport({ report }: { report: ScenarioReportDto }) {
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

export default function ScenarioPanel({ app }: { app: AppDto }) {
  const [scenarios, setScenarios] = useState<ScenarioDto[]>([]);
  const [selectedScenarioId, setSelectedScenarioId] = useState("");
  const [targetScope, setTargetScope] = useState<"service" | "application">("service");
  const [selectedService, setSelectedService] = useState("");
  const [duration, setDuration] = useState("30");
  const [parameters, setParameters] = useState<Record<string, string>>({});
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [scenariosLoading, setScenariosLoading] = useState(true);
  const [scenariosError, setScenariosError] = useState<string | null>(null);
  const [executionError, setExecutionError] = useState<string | null>(null);
  const [report, setReport] = useState<ScenarioReportDto | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const executionInFlight = useRef(false);

  useEffect(() => {
    let active = true;
    setScenariosLoading(true);
    void ScenarioService.getAll().then((items) => {
      if (!active) return;
      setScenarios(items);
      setScenariosError(null);
    }).catch((error: unknown) => {
      if (active) setScenariosError(error instanceof Error ? error.message : "No se pudo cargar el catálogo de escenarios.");
    }).finally(() => {
      if (active) setScenariosLoading(false);
    });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!submitting) return;
    const timer = window.setInterval(() => setElapsedSeconds((current) => current + 1), 1000);
    return () => window.clearInterval(timer);
  }, [submitting]);

  const selectedScenario = scenarios.find((item) => String(item.id) === selectedScenarioId);
  const serviceNames = useMemo(
    () => Array.from(new Set((app.services ?? []).map((service) => service.name).filter(Boolean))),
    [app.services]
  );
  const effectiveService = selectedService || serviceNames[0] || "";
  const parameterDefinitions = selectedScenario
    ? PARAMETER_DEFINITIONS[selectedScenario.function_name] ?? []
    : [];
  const canTargetApplication = selectedScenario?.function_name !== "dependency_latency";
  const durationError = validateNumber(duration, "Duración", 5, 300);
  const parameterErrors: Record<string, string> = {};

  for (const definition of parameterDefinitions) {
    const value = parameters[definition.key]?.trim() ?? "";

    if (definition.kind === "dependency") {
      const options = serviceNames.filter((name) => name !== effectiveService);
      if (!options.length) {
        parameterErrors[definition.key] = "Esta aplicación no tiene otro servicio configurado para usar como dependencia.";
      } else if (!value && !definition.optional) {
        parameterErrors[definition.key] = "Selecciona un servicio distinto al servicio objetivo.";
      }
      continue;
    }

    if (definition.kind === "text") {
      if (!value && !definition.optional) {
        parameterErrors[definition.key] = `${definition.label}: este campo es obligatorio.`;
      } else if (definition.key === "vm_bytes" && value) {
        if (!/^[1-9]\d{0,2}M$/.test(value)) {
          parameterErrors[definition.key] = "Usa el formato nM, por ejemplo 256M; solo se aceptan megabytes enteros.";
        } else if (Number.parseInt(value, 10) > 512) {
          parameterErrors[definition.key] = "El máximo de memoria es 512M. Ingresa 512M o menos.";
        }
      } else if (definition.key === "endpoint" && value && !isValidEndpoint(value)) {
        parameterErrors[definition.key] = "Ingresa una ruta relativa que comience con /, por ejemplo /health; no uses una URL completa.";
      }
      continue;
    }

    if (definition.min !== undefined && definition.max !== undefined) {
      const error = validateNumber(
        value,
        definition.label,
        definition.min,
        definition.max,
        definition.step,
        definition.optional
      );
      if (error) parameterErrors[definition.key] = error;
    }
  }

  if (
    selectedScenario?.function_name === "mixed"
    && parameters.min_users
    && parameters.max_users
    && !parameterErrors.min_users
    && !parameterErrors.max_users
    && Number.isFinite(Number(parameters.min_users))
    && Number.isFinite(Number(parameters.max_users))
    && Number(parameters.max_users) < Number(parameters.min_users)
  ) {
    parameterErrors.max_users = `Usuarios máximos: debe ser igual o mayor que el mínimo (${parameters.min_users}).`;
  }

  const markFieldTouched = (field: string) => {
    setTouchedFields((current) => ({ ...current, [field]: true }));
  };
  const shouldShowFieldError = (field: string, value: string) =>
    Boolean(parameterErrors[field] && (touchedFields[field] || value.trim()));
  const showDurationError = Boolean(durationError && (touchedFields.duration || duration.trim()));
  const scenarioFormReady = Boolean(app.id && selectedScenario)
    && (targetScope === "application" || serviceNames.length > 0)
    && !durationError
    && Object.keys(parameterErrors).length === 0;
  const progress = Math.min(95, Math.round((elapsedSeconds / Math.max(5, Number(duration) || 30)) * 100));

  const changeScenario = (nextScenarioId: string) => {
    setSelectedScenarioId(nextScenarioId);
    setTargetScope("service");
    setParameters({});
    setTouchedFields({});
    setReport(null);
    setExecutionError(null);
  };

  const setParameter = (key: string, value: string) => {
    setParameters((current) => ({ ...current, [key]: value }));
    setReport(null);
    setExecutionError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!scenarioFormReady || !selectedScenario || executionInFlight.current) return;

    const serializedParameters: ScenarioExecutionRequestDto["parameters"] = {};
    for (const definition of parameterDefinitions) {
      const value = parameters[definition.key]?.trim();
      if (!value) continue;
      serializedParameters[definition.key] = definition.key === "vm_bytes" || definition.key === "endpoint"
        || definition.key === "dependency_name"
        ? value
        : Number(value);
    }

    executionInFlight.current = true;
    setSubmitting(true);
    setElapsedSeconds(0);
    setExecutionError(null);
    setReport(null);
    try {
      const request: ScenarioExecutionRequestDto = {
        scenario_id: selectedScenario.id,
        target_scope: targetScope,
        ...(targetScope === "service" && selectedService ? { service_name: selectedService } : {}),
        duration_seconds: Number(duration),
        parameters: serializedParameters,
      };
      setReport(await ScenarioService.execute(app.id, request));
    } catch (error) {
      setExecutionError(error instanceof Error ? error.message : "No se pudo ejecutar el escenario.");
    } finally {
      executionInFlight.current = false;
      setSubmitting(false);
    }
  };

  const renderParameter = (definition: ParameterDefinition) => {
    const value = parameters[definition.key] ?? "";
    const showError = shouldShowFieldError(definition.key, value);
    const errorId = `scenario-parameter-${definition.key}-error`;
    const helperId = `scenario-parameter-${definition.key}-help`;
    if (definition.kind === "dependency") {
      const options = serviceNames.filter((name) => name !== effectiveService);
      return (
        <label className={styles.field} key={definition.key}>
          <span>{definition.label}</span>
          <select
            required
            aria-invalid={showError}
            aria-describedby={showError ? errorId : helperId}
            value={value}
            onChange={(event) => setParameter(definition.key, event.target.value)}
            onBlur={() => markFieldTouched(definition.key)}
            disabled={submitting || options.length === 0}
          >
            <option value="">Selecciona un servicio</option>
            {options.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          {showError ? (
            <small id={errorId} className={styles.fieldError} role="alert">{parameterErrors[definition.key]}</small>
          ) : options.length === 0 ? (
            <small id={helperId}>Añade otro servicio a esta aplicación para configurar una dependencia.</small>
          ) : (
            <small id={helperId}>Selecciona un servicio distinto al servicio objetivo.</small>
          )}
        </label>
      );
    }

    return (
      <label className={styles.field} key={definition.key}>
        <span>{definition.label}{definition.optional ? " (opcional)" : ""}</span>
        <input
          type={definition.kind === "text" ? "text" : "number"}
          id={`scenario-parameter-${definition.key}`}
          value={value}
          placeholder={definition.placeholder}
          min={definition.min}
          max={definition.max}
          step={definition.kind === "text" ? undefined : definition.step ?? 1}
          aria-invalid={showError}
          aria-describedby={showError ? errorId : helperId}
          onChange={(event) => setParameter(definition.key, event.target.value)}
          onBlur={() => markFieldTouched(definition.key)}
          disabled={submitting}
          inputMode={definition.kind === "text" ? undefined : "decimal"}
        />
        {showError ? (
          <small id={errorId} className={styles.fieldError} role="alert">{parameterErrors[definition.key]}</small>
        ) : (
          <small id={helperId}>
            {definition.kind === "text" && definition.key === "vm_bytes"
              ? "Obligatorio: entre 1M y 512M, usando el formato nM (por ejemplo, 256M)."
              : definition.kind === "text" && definition.key === "endpoint"
                ? "Opcional. Usa una ruta relativa de la aplicación, por ejemplo /health."
                : definition.optional
                  ? `Opcional. ${definition.min !== undefined && definition.max !== undefined
                    ? `Acepta valores de ${formatNumber(definition.min)} a ${formatNumber(definition.max)}${typeof definition.step === "number" ? ` en incrementos de ${formatNumber(definition.step)}` : ""}.`
                    : ""}`
                  : `Obligatorio. Acepta valores de ${definition.min !== undefined ? formatNumber(definition.min) : ""} a ${definition.max !== undefined ? formatNumber(definition.max) : ""}${typeof definition.step === "number" ? ` en incrementos de ${formatNumber(definition.step)}` : ""}.`}
          </small>
        )}
      </label>
    );
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Pruebas controladas</p>
          <h2>Escenarios</h2>
          <p>Ejecuta escenarios de caos y carga en una aplicación desplegada.</p>
        </div>
        <span className={styles.appContext}><Server size={15} aria-hidden="true" />{app.name}</span>
      </header>

      {scenariosError && <div className={styles.errorBanner} role="alert"><strong>No se pudo cargar el catálogo de escenarios:</strong> {scenariosError}</div>}

      {scenariosLoading ? (
        <div className={styles.loadingState}><LoaderCircle className={styles.spinner} size={24} /> Cargando escenarios...</div>
      ) : scenarios.length === 0 ? (
        <div className={styles.emptyState}>El catálogo no contiene escenarios disponibles.</div>
      ) : (
        <form className={styles.form} noValidate onSubmit={(event) => void handleSubmit(event)}>
          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Escenario</span>
              <select value={selectedScenarioId} onChange={(event) => changeScenario(event.target.value)} disabled={submitting} required>
                <option value="">Selecciona un escenario</option>
                {scenarios.map((scenario) => (
                  <option key={scenario.id} value={scenario.id}>
                    {scenario.name} · {scenario.category === "chaos" ? "Caos" : "Carga"}
                  </option>
                ))}
              </select>
            </label>
            {canTargetApplication && (
              <label className={styles.field}>
                <span>Destino del escenario</span>
                <select
                  value={targetScope}
                  onChange={(event) => setTargetScope(
                    event.target.value === "application" ? "application" : "service"
                  )}
                  disabled={submitting}
                >
                  <option value="service">Servicio específico</option>
                  <option value="application">Aplicación completa</option>
                </select>
                <small>
                  {targetScope === "application"
                    ? "El backend resolverá el contenedor correspondiente a toda la aplicación."
                    : "Elige un servicio o deja el primero configurado como destino."}
                </small>
              </label>
            )}
            {targetScope === "service" && (
              <label className={styles.field}>
                <span>Servicio objetivo (opcional)</span>
                <select
                  value={selectedService}
                  onChange={(event) => {
                    setSelectedService(event.target.value);
                    setParameter("dependency_name", "");
                  }}
                  disabled={submitting || serviceNames.length === 0}
                >
                  <option value="">Primer servicio configurado ({serviceNames[0] ?? "no disponible"})</option>
                  {serviceNames.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
                <small>Si no lo seleccionas, se usará el primer servicio de la aplicación.</small>
              </label>
            )}
            <label className={styles.field}>
              <span>Duración (segundos)</span>
              <input
                id="scenario-duration"
                type="number"
                min={5}
                max={300}
                step={1}
                aria-invalid={showDurationError}
                aria-describedby={showDurationError ? "scenario-duration-error" : "scenario-duration-help"}
                value={duration}
                onChange={(event) => setDuration(event.target.value)}
                onBlur={() => markFieldTouched("duration")}
                disabled={submitting}
              />
              {showDurationError ? (
                <small id="scenario-duration-error" className={styles.fieldError} role="alert">{durationError}</small>
              ) : (
                <small id="scenario-duration-help">Ingresa un número entero entre 5 y 300 segundos.</small>
              )}
            </label>
          </div>

          {selectedScenario && (
            <div className={styles.scenarioInfo}>
              <span className={`${styles.category} ${selectedScenario.category === "chaos" ? styles.chaos : styles.stress}`}>
                {selectedScenario.category === "chaos" ? "Caos" : "Carga"}
              </span>
              <div><h3>{selectedScenario.name}</h3><p>{selectedScenario.description}</p></div>
            </div>
          )}

          {parameterDefinitions.length > 0 && (
            <section className={styles.parameters}>
              <h3>Parámetros del escenario</h3>
              <div className={styles.formGrid}>{parameterDefinitions.map(renderParameter)}</div>
            </section>
          )}

          {targetScope === "service" && serviceNames.length === 0 && (
            <p className={styles.inlineError}>Esta aplicación no tiene servicios configurados.</p>
          )}

          {executionError && <div className={styles.errorBanner} role="alert">{executionError}</div>}

          {submitting && (
            <div className={styles.progress} role="status" aria-live="polite">
              <div className={styles.progressHeading}>
                <LoaderCircle className={styles.spinner} size={20} />
                <span>Escenario en ejecución… {elapsedSeconds}s transcurridos</span>
                <span>Aprox. {duration}s</span>
              </div>
              <div className={styles.progressTrack}><span style={{ width: `${progress}%` }} /></div>
              <p>La respuesta se mostrará cuando el backend termine la ejecución.</p>
            </div>
          )}

          <button className={styles.submitButton} type="submit" disabled={!scenarioFormReady || submitting}>
            {submitting
              ? <><LoaderCircle className={styles.spinner} size={18} /> Ejecutando…</>
              : <><Play aria-hidden="true" size={17} /> Ejecutar escenario</>}
          </button>
        </form>
      )}

      {report && <ScenarioReport report={report} />}
    </div>
  );
}
