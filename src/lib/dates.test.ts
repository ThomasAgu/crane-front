import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { formatDate, formatDateTime, formatDay, formatShortDateTime, parseApiDate } from "./dates";

beforeEach(() => vi.stubEnv("TZ", "America/Argentina/Buenos_Aires"));
afterEach(() => vi.unstubAllEnvs());

it("pasa a hora local las fechas que la API manda en UTC y sin zona", () => {
  expect(parseApiDate("2026-12-30T13:35:37.292565").toISOString()).toBe("2026-12-30T13:35:37.292Z");
  expect(formatDateTime("2026-12-30T13:35:37.292565")).toBe("30 dic 2026, 10:35");
  expect(formatDateTime("2026-12-30T13:35:37Z")).toBe("30 dic 2026, 10:35");
  expect(formatDateTime("2026-12-30T10:35:37-03:00")).toBe("30 dic 2026, 10:35");
  expect(formatShortDateTime("2026-12-30T03:05:00")).toBe("30 dic, 00:05");
  expect(formatDate("2026-12-31T01:00:00")).toBe("30 dic 2026");
});

it.each(["2026-12-30", "2026-12-30T00:00:00", "2026-12-30T00:00:00Z"])("no corre de día la fecha %s de una tarea", (value) => {
  expect(formatDay(value)).toBe("30 dic 2026");
});

it("no muestra fechas inválidas", () => {
  for (const value of [null, undefined, "", "ayer"]) {
    expect(formatDate(value)).toBe("—");
    expect(formatDay(value, "Sin fecha")).toBe("Sin fecha");
  }
});
