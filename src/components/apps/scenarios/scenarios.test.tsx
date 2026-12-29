import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, test, vi } from "vitest";
import type { AppDto } from "@/lib/dto/AppDto";
import type { ScenarioReportDto } from "@/lib/dto/ScenarioDto";
import { logIn, stubApi } from "@/test/utils";
import { serializeParameters, validateParameters } from "./scenarioParameters";
import ScenarioPanel from "./ScenarioPanel";

const EXECUTE = "POST /scenario/app/1/execute";
const scenario = (id: number, name: string, function_name: string, category = "chaos") => ({
  id, name, function_name, category, description: `Prueba de ${name}`,
});
const catalog = [
  scenario(1, "Latencia", "induce_latency"),
  scenario(2, "Dependencia", "dependency_latency"),
  scenario(3, "CPU", "cpu_bound", "stress"),
  scenario(4, "Caída", "kill_container"),
];
const app = { id: 1, name: "tienda", services: [{ name: "web" }, { name: "base" }] } as AppDto;
const report: ScenarioReportDto = {
  metadata: {
    scenario_id: 1, scenario_name: "Latencia", scenario_category: "chaos", app_id: 1, app_name: "tienda",
    app_host: "", generated_at: "2026-01-01T10:00:00Z",
  },
  execution: { success: true, duration_seconds: 30, error: null, events: [{ ts: 1767261600, msg: "Inicio" }] },
  stress_metrics: null,
  alert_summary: { total_captured: 0, total_firing: 0, total_resolved: 0, alerts: [], unique_alert_names: [] },
  verdict: { result: "PASSED", reasons: ["Sin problemas"] },
};

describe("parámetros", () => {
  const services = ["web", "base"];

  test.each<[string, Record<string, string>, string | null]>([
    ["induce_latency", { latency_ms: "100" }, null],
    ["induce_latency", {}, "obligatorio"],
    ["induce_latency", { latency_ms: "abc" }, "número válido"],
    ["induce_latency", { latency_ms: "0" }, "mínimo es 1"],
    ["induce_latency", { latency_ms: "2001" }, "máximo es"],
    ["induce_latency", { latency_ms: "1.5" }, "incrementos de 1"],
    ["packet_loss", { loss_pct: "2.35" }, null],
    ["linear_load", { max_users: "10", spawn_rate: "0.3" }, null],
    ["linear_load", { max_users: "10" }, null],
    ["memory_stress", { vm_bytes: "256M" }, null],
    ["memory_stress", {}, "obligatorio"],
    ["memory_stress", { vm_bytes: "1G" }, "formato nM"],
    ["memory_stress", { vm_bytes: "513M" }, "512M"],
    ["cpu_bound", { users: "5", endpoint: "/health" }, null],
    ["cpu_bound", { users: "5", endpoint: "//otro.com" }, "ruta relativa"],
    ["mixed", { min_users: "5", max_users: "5", steps: "2" }, null],
    ["mixed", { min_users: "5", max_users: "4", steps: "2" }, "mayor que el mínimo (5)"],
    ["dependency_latency", { dependency_name: "base" }, null],
    ["dependency_latency", {}, "servicio distinto"],
    ["desconocido", {}, null],
  ])("%s con %j", (name, parameters, message) => {
    const errors = Object.values(validateParameters(name, parameters, services, "web"));
    if (message) expect(errors.join()).toContain(message);
    else expect(errors).toEqual([]);
  });

  it("exige otro servicio para probar una dependencia", () => {
    const errors = validateParameters("dependency_latency", {}, ["web"], "web");
    expect(errors.dependency_name).toContain("no tiene otro servicio");
    expect(validateParameters(undefined, {}, services, "web")).toEqual({});
  });

  it("convierte los números y omite los vacíos", () => {
    expect(serializeParameters("cpu_bound", { users: " 5 ", endpoint: "" })).toEqual({ users: 5 });
    expect(serializeParameters("memory_stress", { vm_bytes: "64M" })).toEqual({ vm_bytes: "64M" });
    expect(serializeParameters("dependency_latency", { dependency_name: "base", latency_ms: "10" }))
      .toEqual({ dependency_name: "base", latency_ms: 10 });
  });
});

describe("panel de escenarios", () => {
  beforeEach(() => { logIn(); });
  afterEach(() => { vi.useRealTimers(); });

  const open = async (routes: Record<string, unknown> = {}, target = app) => {
    const calls = stubApi({ "GET /scenario/": catalog, [EXECUTE]: report, ...routes });
    render(<ScenarioPanel app={target} />);
    await waitFor(() => expect(screen.queryByText("Cargando escenarios...")).not.toBeInTheDocument());
    return calls;
  };
  const choose = (label: string | RegExp, option: string) =>
    userEvent.selectOptions(screen.getByLabelText(label), option);
  const submit = () => screen.getByRole("button", { name: "Ejecutar escenario" });

  it("envía el escenario al servicio elegido y muestra el reporte", async () => {
    const calls = await open();
    expect(submit()).toBeDisabled();
    await choose("Escenario", "1");
    expect(submit()).toBeDisabled();
    await choose(/Servicio objetivo/, "base");
    await userEvent.type(screen.getByLabelText(/Latencia \(ms\)/), "250");
    await userEvent.click(submit());
    expect(await screen.findByRole("heading", { name: "PASSED" })).toBeInTheDocument();
    expect(screen.getByText("Sin problemas")).toBeInTheDocument();
    expect(screen.getByText("Inicio")).toBeInTheDocument();
    expect(calls.at(-1)?.body).toEqual({
      scenario_id: 1, target_scope: "service", service_name: "base", duration_seconds: 30,
      parameters: { latency_ms: 250 },
    });
    await choose("Escenario", "4");
    expect(screen.queryByRole("heading", { name: "PASSED" })).not.toBeInTheDocument();
  });

  it("puede apuntar a la aplicación completa", async () => {
    const calls = await open();
    await choose("Escenario", "4");
    await choose(/Destino/, "application");
    expect(screen.queryByLabelText(/Servicio objetivo/)).not.toBeInTheDocument();
    await userEvent.click(submit());
    await screen.findByRole("heading", { name: "PASSED" });
    expect(calls.at(-1)?.body).toEqual({
      scenario_id: 4, target_scope: "application", duration_seconds: 30, parameters: {},
    });
  });

  it("pide una dependencia distinta del servicio objetivo", async () => {
    await open();
    await choose("Escenario", "2");
    expect(screen.queryByLabelText(/Destino/)).not.toBeInTheDocument();
    const dependency = screen.getByLabelText(/Servicio dependiente/);
    expect([...dependency.querySelectorAll("option")].map(({ value }) => value)).toEqual(["", "base"]);
    fireEvent.blur(dependency);
    expect(screen.getByRole("alert")).toHaveTextContent("servicio distinto");
    await choose(/Servicio dependiente/, "base");
    expect(submit()).toBeEnabled();
  });

  it("explica los valores inválidos", async () => {
    await open();
    await choose("Escenario", "3");
    await userEvent.type(screen.getByLabelText(/Usuarios/), "51");
    await userEvent.clear(screen.getByLabelText(/Duración/));
    await userEvent.type(screen.getByLabelText(/Duración/), "4");
    expect(screen.getAllByRole("alert").map(({ textContent }) => textContent)).toEqual([
      "Duración: el valor mínimo es 5.", "Usuarios: el valor máximo es 50.",
    ]);
    expect(submit()).toBeDisabled();
  });

  it("muestra el avance mientras se ejecuta y no permite repetirlo", async () => {
    let finish: (response: Response) => void = () => {};
    await open();
    await choose("Escenario", "4");
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { finish = resolve; })));
    vi.useFakeTimers();
    fireEvent.click(submit());
    fireEvent.submit(document.querySelector("form")!);
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByRole("status")).toHaveTextContent("3s transcurridos");
    expect(screen.getByRole("button", { name: "Ejecutando…" })).toBeDisabled();
    expect(fetch).toHaveBeenCalledOnce();
    await act(async () => { finish(Response.json(report)); });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("muestra los errores del catálogo, de la ejecución y la falta de servicios", async () => {
    const failed = Response.json({ detail: "No responde" }, { status: 503 });
    await open({ [EXECUTE]: failed });
    await choose("Escenario", "4");
    await userEvent.click(submit());
    expect(await screen.findByRole("alert")).toHaveTextContent("No responde");
    await open({ "GET /scenario/": failed });
    expect(screen.getByText("El catálogo no contiene escenarios disponibles.")).toBeInTheDocument();
    await open({}, { ...app, services: [] });
    expect(screen.getByText("Esta aplicación no tiene servicios configurados.")).toBeInTheDocument();
  });

  it("detalla un reporte fallido y lo copia", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failed: ScenarioReportDto = {
      ...report,
      execution: { success: false, duration_seconds: 5, error: "exit 1", events: [] },
      stress_metrics: { total_requests: 10, codes: { ok: true }, errors: [], steps: [1, null] },
      alert_summary: {
        total_captured: 2, total_firing: 1, total_resolved: 1, unique_alert_names: ["caida"],
        alerts: [{ alert_name: "caida", status: "firing", annotations: { summary: "Sin respuesta" } }, {}],
      },
      verdict: { result: "FAILED", reasons: ["Motor: exit 1", "Hubo alertas"] },
    };
    await open({ [EXECUTE]: failed });
    await choose("Escenario", "4");
    await userEvent.click(submit());
    expect(await screen.findByRole("heading", { name: "FAILED" })).toBeInTheDocument();
    for (const text of ["exit 1", "Hubo alertas", "Sin respuesta", "Alerta 2", "Total Requests", "Sin datos", "true"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.queryByText("Motor: exit 1")).not.toBeInTheDocument();
    expect(screen.getByText("El escenario no devolvió eventos.")).toBeInTheDocument();

    const copy = vi.fn<(text: string) => Promise<void>>(async () => {}).mockRejectedValueOnce(new Error("sin permiso"));
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText: copy } }));
    await userEvent.click(screen.getByRole("button", { name: "Copiar JSON" }));
    expect(await screen.findByText(/No se pudo copiar/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Copiar JSON" }));
    expect(await screen.findByRole("button", { name: "Copiado" })).toBeInTheDocument();
    expect(JSON.parse(copy.mock.lastCall![0])).toEqual(failed);
  });
});
