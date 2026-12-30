type DateValue = string | Date | null | undefined;

const LOCALE = "es-AR";

/** La API corre en UTC y manda sus fechas sin zona; sin esto se leerían como hora local. */
export function parseApiDate(value: DateValue): Date {
  if (typeof value !== "string") return value ?? new Date(NaN);
  return new Date(/T[\d:.]+$/.test(value) ? `${value}Z` : value);
}

function format(value: DateValue, options: Intl.DateTimeFormatOptions, fallback: string): string {
  const date = parseApiDate(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleString(LOCALE, options);
}

/** 30 dic 2026 */
export const formatDate = (value: DateValue, fallback = "—") =>
  format(value, { dateStyle: "medium" }, fallback);

/** 30 dic 2026, 10:40 */
export function formatDateTime(value: DateValue, fallback = "—"): string {
  const time = format(value, { timeStyle: "short", hourCycle: "h23" }, "");
  return time ? `${formatDate(value)}, ${time}` : fallback;
}

/** 30 dic, 10:40. Para listas y gráficos, donde el año sobra. */
export const formatShortDateTime = (value: DateValue, fallback = "—") =>
  format(value, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, fallback);

/** Un día del calendario, sin hora: es el mismo en cualquier zona horaria. */
export const formatDay = (value: string | null | undefined, fallback = "—") =>
  format(value?.slice(0, 10), { dateStyle: "medium", timeZone: "UTC" }, fallback);
