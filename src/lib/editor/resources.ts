import type { ResourcesDto } from "@/lib/dto/ServiceDto";

/** Límites como se escriben en el laboratorio: núcleos de CPU y MB de memoria. */
export interface ResourceFields {
  cpus?: string;
  memory?: string;
  maxCpus?: string;
  maxMemory?: string;
}

const MEGABYTES: Record<string, number> = { b: 1 / 1024 ** 2, k: 1 / 1024, m: 1, g: 1024 };

const limits = (cpus = "", memory = "") => ({
  ...(cpus.trim() && { cpus: cpus.trim().replace(",", ".") }),
  ...(memory.trim() && { memory: `${memory.trim()}M` }),
});

const megabytes = (memory?: string | null) => {
  const [, amount, unit] = /^([\d.]+)([bkmg]?)b?$/i.exec(memory ?? "") ?? [];
  return amount ? String(Math.round(Number(amount) * MEGABYTES[unit.toLowerCase() || "b"])) : "";
};

export function toResources({ cpus, memory, maxCpus, maxMemory }: ResourceFields): ResourcesDto | undefined {
  const resources = { limits: limits(cpus, memory), max: limits(maxCpus, maxMemory) };
  return Object.keys({ ...resources.limits, ...resources.max }).length ? resources : undefined;
}

export const fromResources = (resources?: ResourcesDto | null): ResourceFields => ({
  cpus: resources?.limits?.cpus ?? "",
  memory: megabytes(resources?.limits?.memory),
  maxCpus: resources?.max?.cpus ?? "",
  maxMemory: megabytes(resources?.max?.memory),
});

/** Qué está mal en los límites, o null. */
export function resourcesProblem(resources?: ResourcesDto | null): string | null {
  const { cpus, memory, maxCpus, maxMemory } = fromResources(resources);
  const written = [resources?.limits?.memory, resources?.max?.memory].filter(Boolean).length;
  const isCpu = (value?: string) => !value || Number(value) >= 0.01;
  if (!isCpu(cpus) || !isCpu(maxCpus)) return "Escribí la CPU en núcleos, por ejemplo 0.5.";
  if ([memory, maxMemory].filter((value) => Number(value) >= 6).length !== written) {
    return "Escribí la memoria en MB, por ejemplo 256. El mínimo es 6.";
  }
  const isTopWrong = (limit?: string, top?: string) => Boolean(top) && (!limit || Number(top) < Number(limit));
  if (isTopWrong(cpus, maxCpus) || isTopWrong(memory, maxMemory)) {
    return "Cada máximo necesita su límite inicial, y no puede ser menor.";
  }
  return null;
}

/** Los límites en una línea, o nada si no hay. */
export function describeResources(resources?: ResourcesDto | null): string {
  const { cpus, memory, maxCpus, maxMemory } = fromResources(resources);
  const line = (value: string | undefined, unit: string, top?: string) =>
    value && `${value} ${unit}${top ? ` (máximo ${top})` : ""}`;
  return [line(cpus, "CPU", maxCpus), line(memory, "MB de memoria", maxMemory)].filter(Boolean).join(" · ");
}
