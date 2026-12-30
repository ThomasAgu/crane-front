import type { ScenarioCategory, ScenarioDto } from "@/lib/dto/ScenarioDto";

const LABELS: Record<string, string> = {
  induce_latency: "Latencia de red",
  packet_loss: "Pérdida de paquetes",
  bandwidth_limit: "Ancho de banda limitado",
  cpu_stress: "Saturación de CPU",
  memory_stress: "Presión de memoria",
  disk_io_limit: "Disco exigido",
  kill_container: "Caída del contenedor",
  restart_loop: "Reinicios en bucle",
  pause_container: "Contenedor congelado",
  dependency_latency: "Dependencia lenta",
  linear_load: "Carga gradual",
  spike: "Pico de tráfico",
  soak: "Carga sostenida",
  cpu_bound: "Tráfico intensivo en CPU",
  io_bound: "Tráfico intensivo en E/S",
  large_payload: "Envíos pesados",
  spike_plateau: "Pico y meseta",
  mixed: "Carga escalonada",
};

export const CATEGORY_LABELS: Record<ScenarioCategory, string> = { chaos: "Caos", stress: "Carga" };

/** La API espera como máximo estos segundos después de matar el contenedor. */
export const KILL_CONTAINER_MAX_SECONDS = 15;

/** Nombre en español; un escenario nuevo de la API conserva el suyo. */
export function getScenarioLabel({ function_name, name }: ScenarioDto): string {
  return LABELS[function_name] ?? name;
}

/** Segundos que dura la prueba, sin contar la espera de alertas. */
export function getActiveSeconds(functionName: string, duration: number): number {
  return functionName === "kill_container" ? Math.min(duration, KILL_CONTAINER_MAX_SECONDS) : duration;
}

/** Al terminar estos escenarios, la API espera hasta un minuto a que lleguen las alertas. */
export function waitsForAlerts(functionName: string): boolean {
  return functionName === "kill_container" || functionName === "restart_loop";
}
