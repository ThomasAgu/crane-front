"use client";

import { FormEvent, useMemo, useState } from "react";
import { LoaderCircle, Play, Server } from "lucide-react";
import { useScenarioCatalog, useScenarioExecution } from "@/hooks/useScenarios";
import type { AppDto } from "@/lib/dto/AppDto";
import { getParameterDefinitions, serializeParameters, validateNumber, validateParameters } from "./scenarioParameters";
import ScenarioParameterField from "./ScenarioParameterField";
import ScenarioReport from "./ScenarioReport";
import styles from "./ScenarioPanel.module.css";

export default function ScenarioPanel({ app }: { app: AppDto }) {
  const { scenarios, loading: scenariosLoading, error: scenariosError } = useScenarioCatalog();
  const { report, error: executionError, running: submitting, elapsedSeconds, clear, execute } = useScenarioExecution(app.id);
  const [selectedScenarioId, setSelectedScenarioId] = useState("");
  const [targetScope, setTargetScope] = useState<"service" | "application">("service");
  const [selectedService, setSelectedService] = useState("");
  const [duration, setDuration] = useState("30");
  const [parameters, setParameters] = useState<Record<string, string>>({});
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});

  const selectedScenario = scenarios.find((item) => String(item.id) === selectedScenarioId);
  const serviceNames = useMemo(
    () => Array.from(new Set((app.services ?? []).map((service) => service.name).filter(Boolean))),
    [app.services]
  );
  const effectiveService = selectedService || serviceNames[0] || "";
  const functionName = selectedScenario?.function_name;
  const parameterDefinitions = getParameterDefinitions(functionName);
  const canTargetApplication = functionName !== "dependency_latency";
  const durationError = validateNumber(duration, "Duración", 5, 300);
  const parameterErrors = validateParameters(functionName, parameters, serviceNames, effectiveService);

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
    clear();
  };

  const setParameter = (key: string, value: string) => {
    setParameters((current) => ({ ...current, [key]: value }));
    clear();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!scenarioFormReady || !selectedScenario) return;

    void execute({
      scenario_id: selectedScenario.id,
      target_scope: targetScope,
      ...(targetScope === "service" && selectedService ? { service_name: selectedService } : {}),
      duration_seconds: Number(duration),
      parameters: serializeParameters(selectedScenario.function_name, parameters),
    });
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
        <form className={styles.form} noValidate onSubmit={handleSubmit}>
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
              <div className={styles.formGrid}>
                {parameterDefinitions.map((definition) => {
                  const value = parameters[definition.key] ?? "";
                  return (
                    <ScenarioParameterField
                      key={definition.key}
                      definition={definition}
                      value={value}
                      error={shouldShowFieldError(definition.key, value) ? parameterErrors[definition.key] : undefined}
                      dependencies={serviceNames.filter((name) => name !== effectiveService)}
                      disabled={submitting}
                      onChange={(nextValue) => setParameter(definition.key, nextValue)}
                      onBlur={() => markFieldTouched(definition.key)}
                    />
                  );
                })}
              </div>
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
