"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, Play } from "lucide-react";
import { useScenarioCatalog, useScenarioExecution } from "@/hooks/useScenarios";
import type { AppDto } from "@/lib/dto/AppDto";
import type { ScenarioDto } from "@/lib/dto/ScenarioDto";
import { getScenarioLabel, KILL_CONTAINER_MAX_SECONDS } from "./scenarioCatalog";
import {
  DURATION, getDefaultParameters, getParameterDefinitions, serializeParameters, validateNumber, validateParameters,
} from "./scenarioParameters";
import ScenarioParameterField from "./ScenarioParameterField";
import ScenarioPicker from "./ScenarioPicker";
import ScenarioProgress from "./ScenarioProgress";
import ScenarioReport from "./ScenarioReport";
import styles from "./ScenarioPanel.module.css";

export default function ScenarioPanel({ app }: { app: AppDto }) {
  const { scenarios, loading, error: catalogError, reload } = useScenarioCatalog();
  const { report, error: executionError, running, elapsedSeconds, clear, execute } = useScenarioExecution(app.id);
  const [scenario, setScenario] = useState<ScenarioDto>();
  const [wholeApp, setWholeApp] = useState(false);
  const [selectedService, setSelectedService] = useState("");
  const [duration, setDuration] = useState(DURATION.defaultValue ?? "");
  const [parameters, setParameters] = useState<Record<string, string>>({});
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);

  const serviceNames = useMemo(
    () => Array.from(new Set((app.services ?? []).map((service) => service.name).filter(Boolean))),
    [app.services]
  );
  const service = selectedService || serviceNames[0] || "";
  const functionName = scenario?.function_name;
  const definitions = getParameterDefinitions(functionName);
  const durationError = validateNumber(duration, DURATION);
  const errors: Record<string, string> = {
    ...(durationError ? { [DURATION.key]: durationError } : {}),
    ...validateParameters(functionName, parameters, serviceNames, service),
  };
  const invalidLabels = [DURATION, ...definitions].filter(({ key }) => errors[key]).map(({ label }) => label);
  const ready = Boolean(scenario) && serviceNames.length > 0 && invalidLabels.length === 0;
  const summary = scenario
    ? `${getScenarioLabel(scenario)} sobre ${wholeApp ? "toda la app" : service} durante ${duration} s`
    : "";
  const status = !scenario
    ? "Elegí un escenario para empezar."
    : !serviceNames.length
      ? "Esta app no tiene servicios para probar."
      : invalidLabels.length
        ? `Revisá: ${invalidLabels.join(", ")}.`
        : summary;

  const view = running ? "running" : report ? "report" : "form";
  const previousView = useRef(view);
  useEffect(() => {
    if (previousView.current !== view) headingRef.current?.focus();
    previousView.current = view;
  }, [view]);

  const changeScenario = (next: ScenarioDto) => {
    setScenario(next);
    setWholeApp(false);
    setParameters(getDefaultParameters(next.function_name));
    setTouchedFields({});
    clear();
  };
  const setParameter = (key: string, value: string) => setParameters((current) => ({ ...current, [key]: value }));
  const touch = (key: string) => setTouchedFields((current) => ({ ...current, [key]: true }));
  const visibleError = (key: string, value: string) => (touchedFields[key] || value.trim() ? errors[key] : undefined);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || !scenario) return;
    void execute({
      scenario_id: scenario.id,
      ...(wholeApp ? { target_scope: "application" } : { target_scope: "service", service_name: service }),
      duration_seconds: Number(duration),
      parameters: serializeParameters(scenario.function_name, parameters),
    });
  };

  if (scenario && view === "running") {
    return (
      <div className={styles.container}>
        <ScenarioProgress
          functionName={scenario.function_name}
          duration={Number(duration)}
          elapsedSeconds={elapsedSeconds}
          summary={summary}
          headingRef={headingRef}
        />
      </div>
    );
  }
  if (scenario && report) {
    return (
      <div className={styles.container}>
        <ScenarioReport report={report} title={getScenarioLabel(scenario)} onReset={clear} headingRef={headingRef} />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h2 ref={headingRef} tabIndex={-1}>Escenarios</h2>
        <p>Probá cómo responde la app ante fallas y picos de tráfico.</p>
      </header>

      {loading ? (
        <p className={styles.emptyState} role="status"><LoaderCircle className={styles.spinner} size={20} aria-hidden="true" /> Cargando escenarios…</p>
      ) : catalogError ? (
        <div className={styles.errorBanner} role="alert">
          <p><strong>No se pudieron cargar los escenarios.</strong> {catalogError}</p>
          <button type="button" className={styles.secondaryButton} onClick={reload}>Reintentar</button>
        </div>
      ) : scenarios.length === 0 ? (
        <p className={styles.emptyState}>No hay escenarios disponibles.</p>
      ) : (
        <form className={styles.form} noValidate onSubmit={handleSubmit}>
          <ScenarioPicker scenarios={scenarios} selectedId={scenario?.id} onSelect={changeScenario} />

          {scenario && serviceNames.length > 0 && (
            <section className={styles.step} aria-labelledby="scenario-settings">
              <h3 id="scenario-settings" className={styles.stepTitle}>2. Configuralo</h3>
              <fieldset className={styles.targets}>
                <legend>Aplicar a</legend>
                {serviceNames.map((name) => (
                  <label key={name}>
                    <input
                      type="radio"
                      name="target"
                      checked={!wholeApp && name === service}
                      onChange={() => {
                        setWholeApp(false);
                        setSelectedService(name);
                        if (parameters.dependency_name === name) setParameter("dependency_name", "");
                      }}
                    />
                    <span>{name}</span>
                  </label>
                ))}
                {functionName !== "dependency_latency" && (
                  <label>
                    <input type="radio" name="target" checked={wholeApp} onChange={() => setWholeApp(true)} />
                    <span>Toda la app</span>
                  </label>
                )}
              </fieldset>
              <div className={styles.fields}>
                <ScenarioParameterField
                  definition={DURATION}
                  value={duration}
                  error={visibleError(DURATION.key, duration)}
                  hint={functionName === "kill_container" ? `De 5 a 300. Más de ${KILL_CONTAINER_MAX_SECONDS} s no cambia la prueba.` : undefined}
                  onChange={setDuration}
                  onBlur={() => touch(DURATION.key)}
                />
                {definitions.map((definition) => {
                  const value = parameters[definition.key] ?? "";
                  return (
                    <ScenarioParameterField
                      key={definition.key}
                      definition={definition}
                      value={value}
                      error={visibleError(definition.key, value)}
                      dependencies={serviceNames.filter((name) => name !== service)}
                      onChange={(nextValue) => setParameter(definition.key, nextValue)}
                      onBlur={() => touch(definition.key)}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {executionError && (
            <div className={styles.errorBanner} role="alert">
              <p><strong>No se pudo ejecutar el escenario.</strong> {executionError}</p>
            </div>
          )}

          <div className={styles.submitBar}>
            <p id="scenario-status" className={ready ? styles.ready : undefined}>{status}</p>
            <button className={styles.primaryButton} type="submit" disabled={!ready} aria-describedby="scenario-status">
              <Play aria-hidden="true" size={17} /> Ejecutar escenario
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
