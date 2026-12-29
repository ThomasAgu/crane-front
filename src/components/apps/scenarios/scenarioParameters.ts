import type { ScenarioExecutionRequestDto } from "@/lib/dto/ScenarioDto";

export type ParameterDefinition = {
  key: string;
  label: string;
  min?: number;
  max?: number;
  step?: number | "any";
  unit?: string;
  /** El valor que usa la API si no se envía el parámetro. */
  defaultValue?: string;
  optional?: boolean;
  kind?: "text" | "dependency";
};

export const DURATION: ParameterDefinition = { key: "duration", label: "Duración", min: 5, max: 300, unit: "s", defaultValue: "30" };

const users = (key: string, label: string, defaultValue: string): ParameterDefinition =>
  ({ key, label, min: 1, max: 50, defaultValue });
const spawnRate = (defaultValue: string): ParameterDefinition =>
  ({ key: "spawn_rate", label: "Usuarios nuevos por segundo", min: 0.1, max: 10, step: 0.1, defaultValue, optional: true });
const endpoint = (defaultValue: string): ParameterDefinition =>
  ({ key: "endpoint", label: "Ruta", kind: "text", defaultValue, optional: true });

export const PARAMETER_DEFINITIONS: Record<string, ParameterDefinition[]> = {
  induce_latency: [{ key: "latency_ms", label: "Latencia", min: 1, max: 2000, unit: "ms", defaultValue: "200" }],
  packet_loss: [{ key: "loss_pct", label: "Paquetes perdidos", min: 0, max: 50, step: "any", unit: "%", defaultValue: "10" }],
  bandwidth_limit: [{ key: "rate_kbps", label: "Ancho de banda", min: 64, max: 100000, unit: "kbps", defaultValue: "512" }],
  cpu_stress: [{ key: "workers", label: "Procesos", min: 1, max: 4, defaultValue: "2" }],
  memory_stress: [{ key: "vm_bytes", label: "Memoria", min: 1, max: 512, unit: "MB", defaultValue: "256" }],
  restart_loop: [{ key: "restarts", label: "Reinicios", min: 1, max: 5, defaultValue: "3" }],
  dependency_latency: [
    { key: "dependency_name", label: "Dependencia a demorar", kind: "dependency" },
    { key: "latency_ms", label: "Latencia", min: 1, max: 2000, unit: "ms", defaultValue: "500", optional: true },
  ],
  linear_load: [users("max_users", "Usuarios máximos", "50"), spawnRate("1")],
  spike: [users("peak_users", "Usuarios en el pico", "50"), spawnRate("10")],
  soak: [users("users", "Usuarios", "20")],
  cpu_bound: [users("users", "Usuarios", "30"), endpoint("/cpu")],
  io_bound: [users("users", "Usuarios", "30"), endpoint("/io")],
  large_payload: [
    users("users", "Usuarios", "10"),
    { key: "payload_kb", label: "Tamaño de cada envío", min: 1, max: 256, unit: "KB", defaultValue: "256" },
  ],
  spike_plateau: [users("peak_users", "Usuarios en el pico", "50"), users("plateau_users", "Usuarios en la meseta", "50")],
  mixed: [
    users("min_users", "Usuarios mínimos", "10"),
    users("max_users", "Usuarios máximos", "50"),
    { key: "steps", label: "Etapas", min: 1, max: 5, defaultValue: "4" },
  ],
};

function isValidEndpoint(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !/\s/.test(value);
}

export function getParameterDefinitions(functionName?: string): ParameterDefinition[] {
  return functionName ? PARAMETER_DEFINITIONS[functionName] ?? [] : [];
}

export function getDefaultParameters(functionName?: string): Record<string, string> {
  return Object.fromEntries(getParameterDefinitions(functionName).map(({ key, defaultValue = "" }) => [key, defaultValue]));
}

export function formatNumber(value: number): string {
  return value.toLocaleString("es-AR", { maximumFractionDigits: 2 });
}

export function validateNumber(value: string, { min = -Infinity, max = Infinity, step = 1, optional }: ParameterDefinition): string | undefined {
  if (!value.trim()) return optional ? undefined : "Completá este campo.";

  const parsedValue = Number(value);
  if (!Number.isFinite(parsedValue)) return "Ingresá un número válido.";
  if (parsedValue < min) return `El valor mínimo es ${formatNumber(min)}.`;
  if (parsedValue > max) return `El valor máximo es ${formatNumber(max)}.`;

  if (step !== "any") {
    const incrementsFromMin = (parsedValue - min) / step;
    if (Math.abs(incrementsFromMin - Math.round(incrementsFromMin)) > 1e-8) {
      return step === 1 ? "Usá un número entero." : `Usá incrementos de ${formatNumber(step)}.`;
    }
  }
}

/** Un mensaje por cada parámetro que falta o no es válido. */
export function validateParameters(
  functionName: string | undefined,
  parameters: Record<string, string>,
  serviceNames: string[],
  targetService: string
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const definition of getParameterDefinitions(functionName)) {
    const value = parameters[definition.key]?.trim() ?? "";
    let error: string | undefined;

    if (definition.kind === "dependency") {
      if (!serviceNames.some((name) => name !== targetService)) error = "Esta app no tiene otro servicio para usar como dependencia.";
      else if (!value) error = "Elegí un servicio.";
    } else if (definition.kind === "text") {
      if (value && !isValidEndpoint(value)) error = "Ingresá una ruta que empiece con /, por ejemplo /health.";
    } else {
      error = validateNumber(value, definition);
    }
    if (error) errors[definition.key] = error;
  }

  if (
    functionName === "mixed" && !errors.min_users && !errors.max_users
    && Number(parameters.max_users) < Number(parameters.min_users)
  ) {
    errors.max_users = `Debe ser igual o mayor que el mínimo (${parameters.min_users}).`;
  }

  return errors;
}

/** Convierte los valores del formulario a los tipos que espera la API y omite los vacíos. */
export function serializeParameters(functionName: string, parameters: Record<string, string>) {
  const serialized: ScenarioExecutionRequestDto["parameters"] = {};
  for (const { key, kind } of getParameterDefinitions(functionName)) {
    const value = parameters[key]?.trim();
    if (!value) continue;
    if (key === "vm_bytes") serialized[key] = `${Number(value)}M`;
    else serialized[key] = kind ? value : Number(value);
  }
  return serialized;
}
