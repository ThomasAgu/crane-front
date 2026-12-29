import { useEffect, useRef, useState } from "react";
import { ScenarioService } from "@/lib/api/scenarioService";
import type { ScenarioDto, ScenarioExecutionRequestDto, ScenarioReportDto } from "@/lib/dto/ScenarioDto";

/** Catálogo de escenarios disponibles. */
export function useScenarioCatalog() {
  const [scenarios, setScenarios] = useState<ScenarioDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void ScenarioService.getAll().then((items) => {
      if (active) setScenarios(items);
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : "No se pudo cargar el catálogo de escenarios.");
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [attempt]);

  return { scenarios, loading, error, reload: () => setAttempt((current) => current + 1) };
}

/** Ejecuta un escenario por vez y cuenta los segundos transcurridos. */
export function useScenarioExecution(appId: number) {
  const [report, setReport] = useState<ScenarioReportDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setElapsedSeconds((current) => current + 1), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const clear = () => {
    setReport(null);
    setError(null);
  };

  const execute = async (request: ScenarioExecutionRequestDto) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRunning(true);
    setElapsedSeconds(0);
    clear();
    try {
      setReport(await ScenarioService.execute(appId, request));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo ejecutar el escenario.");
    } finally {
      inFlight.current = false;
      setRunning(false);
    }
  };

  return { report, error, running, elapsedSeconds, clear, execute };
}
