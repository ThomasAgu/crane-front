import type { ScenarioExecutionRequestDto } from "@/lib/dto/ScenarioDto";

export type ParameterDefinition = {
  key: string;
  label: string;
  min?: number;
  max?: number;
  step?: number | "any";
  optional?: boolean;
  kind?: "text" | "dependency";
  placeholder?: string;
};

export const PARAMETER_DEFINITIONS: Record<string, ParameterDefinition[]> = {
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

export function getParameterDefinitions(functionName?: string): ParameterDefinition[] {
  return functionName ? PARAMETER_DEFINITIONS[functionName] ?? [] : [];
}

export function formatNumber(value: number): string {
  return value.toLocaleString("es", { maximumFractionDigits: 2 });
}

export function validateNumber(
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

/** Un mensaje por cada parámetro que falta o no es válido. */
export function validateParameters(
  functionName: string | undefined,
  parameters: Record<string, string>,
  serviceNames: string[],
  targetService: string
): Record<string, string> {
  const definitions = getParameterDefinitions(functionName);
  const errors: Record<string, string> = {};

  for (const definition of definitions) {
    const value = parameters[definition.key]?.trim() ?? "";

    if (definition.kind === "dependency") {
      const options = serviceNames.filter((name) => name !== targetService);
      if (!options.length) {
        errors[definition.key] = "Esta aplicación no tiene otro servicio configurado para usar como dependencia.";
      } else if (!value && !definition.optional) {
        errors[definition.key] = "Selecciona un servicio distinto al servicio objetivo.";
      }
      continue;
    }

    if (definition.kind === "text") {
      if (!value && !definition.optional) {
        errors[definition.key] = `${definition.label}: este campo es obligatorio.`;
      } else if (definition.key === "vm_bytes" && value) {
        if (!/^[1-9]\d{0,2}M$/.test(value)) {
          errors[definition.key] = "Usa el formato nM, por ejemplo 256M; solo se aceptan megabytes enteros.";
        } else if (Number.parseInt(value, 10) > 512) {
          errors[definition.key] = "El máximo de memoria es 512M. Ingresa 512M o menos.";
        }
      } else if (definition.key === "endpoint" && value && !isValidEndpoint(value)) {
        errors[definition.key] = "Ingresa una ruta relativa que comience con /, por ejemplo /health; no uses una URL completa.";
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
      if (error) errors[definition.key] = error;
    }
  }

  if (
    functionName === "mixed"
    && parameters.min_users
    && parameters.max_users
    && !errors.min_users
    && !errors.max_users
    && Number.isFinite(Number(parameters.min_users))
    && Number.isFinite(Number(parameters.max_users))
    && Number(parameters.max_users) < Number(parameters.min_users)
  ) {
    errors.max_users = `Usuarios máximos: debe ser igual o mayor que el mínimo (${parameters.min_users}).`;
  }

  return errors;
}

/** Convierte los valores del formulario a los tipos que espera la API y omite los vacíos. */
export function serializeParameters(functionName: string, parameters: Record<string, string>) {
  const serialized: ScenarioExecutionRequestDto["parameters"] = {};
  for (const definition of getParameterDefinitions(functionName)) {
    const value = parameters[definition.key]?.trim();
    if (!value) continue;
    serialized[definition.key] = definition.key === "vm_bytes" || definition.key === "endpoint"
      || definition.key === "dependency_name"
      ? value
      : Number(value);
  }
  return serialized;
}
