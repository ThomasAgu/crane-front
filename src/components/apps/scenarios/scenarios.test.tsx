import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, test, vi } from "vitest";
import type { AppDto } from "@/lib/dto/AppDto";
import type { ScenarioReportDto } from "@/lib/dto/ScenarioDto";
import { logIn, stubApi } from "@/test/utils";
import { getDefaultParameters, PARAMETER_DEFINITIONS, serializeParameters, validateParameters } from "./scenarioParameters";
import ScenarioPanel from "./ScenarioPanel";

const EXECUTE = "POST /scenario/app/1/execute";
const scenario = (id: number, name: string, function_name: string, category = "chaos") => ({
  id, name, function_name, category, description: `Prueba de ${name}`,
});
const catalog = [
  scenario(1, "Network Latency Spike", "induce_latency"),
  scenario(2, "Dependency Degradation", "dependency_latency"),
  scenario(3, "CPU-bound Traffic", "cpu_bound", "stress"),
  scenario(4, "Kill Container", "kill_container"),
  scenario(5, "Escenario nuevo", "sin_traducir"),
];
const app = { id: 1, name: "tienda", services: [{ name: "web" }, { name: "base" }] } as AppDto;
const report: ScenarioReportDto = {
  metadata: {
    scenario_id: 1, scenario_name: "Network Latency Spike", scenario_category: "chaos", app_id: 1, app_name: "tienda",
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
    ["induce_latency", {}, "Completá"],
    ["induce_latency", { latency_ms: "abc" }, "número válido"],
    ["induce_latency", { latency_ms: "0" }, "mínimo es 1"],
    ["induce_latency", { latency_ms: "2001" }, "máximo es"],
    ["induce_latency", { latency_ms: "1.5" }, "número entero"],
    ["packet_loss", { loss_pct: "2.35" }, null],
    ["linear_load", { max_users: "10", spawn_rate: "0.3" }, null],
    ["linear_load", { max_users: "10", spawn_rate: "0.35" }, "incrementos de 0,1"],
    ["linear_load", { max_users: "10" }, null],
    ["memory_stress", { vm_bytes: "256" }, null],
    ["memory_stress", {}, "Completá"],
    ["memory_stress", { vm_bytes: "513" }, "máximo es 512"],
    ["cpu_bound", { users: "5", endpoint: "/health" }, null],
    ["cpu_bound", { users: "5", endpoint: "//otro.com" }, "empiece con /"],
    ["mixed", { min_users: "5", max_users: "5", steps: "2" }, null],
    ["mixed", { min_users: "5", max_users: "4", steps: "2" }, "mayor que el mínimo (5)"],
    ["dependency_latency", { dependency_name: "base" }, null],
    ["dependency_latency", {}, "Elegí un servicio"],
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

  it("propone valores válidos para todos los escenarios", () => {
    for (const name of Object.keys(PARAMETER_DEFINITIONS)) {
      const parameters = getDefaultParameters(name);
      if (name === "dependency_latency") parameters.dependency_name = "base";
      expect(validateParameters(name, parameters, services, "web"), name).toEqual({});
    }
  });

  it("convierte los números y omite los vacíos", () => {
    expect(serializeParameters("cpu_bound", { users: " 5 ", endpoint: "" })).toEqual({ users: 5 });
    expect(serializeParameters("memory_stress", { vm_bytes: "64" })).toEqual({ vm_bytes: "64M" });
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
    await waitFor(() => expect(screen.queryByText("Cargando escenarios…")).not.toBeInTheDocument());
    return calls;
  };
  const choose = (name: string) => userEvent.click(screen.getByRole("radio", { name }));
  const submit = () => screen.getByRole("button", { name: "Ejecutar escenario" });
  const retype = async (label: string, value: string) => {
    await userEvent.clear(screen.getByLabelText(label));
    if (value) await userEvent.type(screen.getByLabelText(label), value);
  };

  it("envía el escenario al servicio elegido, muestra el reporte y conserva la configuración", async () => {
    const calls = await open();
    expect(submit()).toBeDisabled();
    expect(submit()).toHaveAccessibleDescription("Elegí un escenario para empezar.");
    await choose("Latencia de red");
    expect(screen.getByLabelText("Latencia")).toHaveValue(200);
    await choose("base");
    await retype("Latencia", "250");
    expect(submit()).toHaveAccessibleDescription("Latencia de red sobre base durante 30 s");
    await userEvent.click(submit());

    expect(await screen.findByRole("heading", { name: "Aprobado" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Reporte: Latencia de red" })).toHaveFocus();
    expect(screen.getByText("Sin problemas")).toBeInTheDocument();
    expect(screen.getByText("Inicio")).toBeInTheDocument();
    expect(calls.at(-1)?.body).toEqual({
      scenario_id: 1, target_scope: "service", service_name: "base", duration_seconds: 30,
      parameters: { latency_ms: 250 },
    });

    await userEvent.click(screen.getByRole("button", { name: "Volver a configurar" }));
    expect(screen.queryByRole("heading", { name: "Aprobado" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Escenarios" })).toHaveFocus();
    expect(screen.getByRole("radio", { name: "base" })).toBeChecked();
    expect(screen.getByLabelText("Latencia")).toHaveValue(250);
  });

  it("filtra por tipo y conserva el nombre de los escenarios sin traducir", async () => {
    await open();
    expect(screen.getByRole("radio", { name: "Escenario nuevo" })).toBeInTheDocument();
    expect(screen.getByText("Kill Container")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Carga 1" }));
    expect(screen.getAllByRole("radio")).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Tráfico intensivo en CPU" })).toBeInTheDocument();
  });

  it("puede apuntar a la aplicación completa", async () => {
    const calls = await open();
    await choose("Caída del contenedor");
    expect(screen.getByLabelText("Duración")).toHaveAccessibleDescription(/Más de 15 s no cambia/);
    await choose("Toda la app");
    await userEvent.click(submit());
    await screen.findByRole("heading", { name: "Aprobado" });
    expect(calls.at(-1)?.body).toEqual({
      scenario_id: 4, target_scope: "application", duration_seconds: 30, parameters: {},
    });
  });

  it("pide una dependencia distinta del servicio objetivo", async () => {
    await open();
    await choose("Dependencia lenta");
    expect(screen.queryByRole("radio", { name: "Toda la app" })).not.toBeInTheDocument();
    const dependency = screen.getByLabelText("Dependencia a demorar");
    expect([...dependency.querySelectorAll("option")].map(({ value }) => value)).toEqual(["", "base"]);
    expect(submit()).toHaveAccessibleDescription("Revisá: Dependencia a demorar.");
    fireEvent.blur(dependency);
    expect(screen.getByRole("alert")).toHaveTextContent("Elegí un servicio.");
    await userEvent.selectOptions(dependency, "base");
    expect(submit()).toBeEnabled();
    await choose("base");
    expect(submit()).toBeDisabled();
  });

  it("explica los valores inválidos", async () => {
    await open();
    await choose("Tráfico intensivo en CPU");
    await retype("Usuarios", "51");
    await retype("Duración", "4");
    expect(screen.getAllByRole("alert").map(({ textContent }) => textContent)).toEqual([
      "El valor mínimo es 5.", "El valor máximo es 50.",
    ]);
    expect(submit()).toHaveAccessibleDescription("Revisá: Duración, Usuarios.");
    expect(submit()).toBeDisabled();
  });

  test.each([
    ["Caída del contenedor", 15, /esperando alertas/],
    ["Latencia de red", 30, /armando el reporte/],
  ])("muestra el avance de %s sin fingir un porcentaje al final", async (name, seconds, finishing) => {
    let finish: (response: Response) => void = () => {};
    await open();
    await choose(name);
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => { finish = resolve; })));
    vi.useFakeTimers();
    fireEvent.submit(document.querySelector("form")!);
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByRole("status")).toHaveTextContent("Ejecutando la prueba…");
    expect(screen.getByText(`3 de ${seconds} s`)).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(Math.round(300 / seconds)));
    expect(document.querySelector("form")).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync((seconds - 3) * 1000));
    expect(screen.getByRole("status")).toHaveTextContent(finishing);
    expect(screen.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow");
    expect(fetch).toHaveBeenCalledOnce();
    await act(async () => { finish(Response.json(report)); });
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("muestra el error de la ejecución y conserva el formulario", async () => {
    const failed = Response.json({ detail: "No responde" }, { status: 503 });
    await open({ [EXECUTE]: failed });
    await choose("Caída del contenedor");
    await userEvent.click(submit());
    expect(await screen.findByRole("alert")).toHaveTextContent("No responde");
    expect(screen.getByRole("radio", { name: "Caída del contenedor" })).toBeChecked();
  });

  it("permite reintentar si falla el catálogo", async () => {
    await open({ "GET /scenario/": Response.json({ detail: "No responde" }, { status: 503 }) });
    expect(screen.getByRole("alert")).toHaveTextContent("No responde");
    expect(screen.queryByText("No hay escenarios disponibles.")).not.toBeInTheDocument();
    stubApi({ "GET /scenario/": [] });
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("No hay escenarios disponibles.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("avisa si la app no tiene servicios", async () => {
    await open({}, { ...app, services: [] });
    await choose("Caída del contenedor");
    expect(submit()).toHaveAccessibleDescription("Esta app no tiene servicios para probar.");
    expect(submit()).toBeDisabled();
  });

  it("detalla un reporte fallido y lo copia", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failed: ScenarioReportDto = {
      ...report,
      metadata: { ...report.metadata, scenario_category: "stress", generated_at: "?" },
      execution: { success: false, duration_seconds: 5, error: "exit 1", events: [] },
      stress_metrics: {
        total_requests: 1482, failed_requests: 121, avg_response_time_ms: 486.21, p95_response_time_ms: 2310,
        p99_response_time_ms: 3890, max_response_time_ms: 5120, requests_per_second: 48.7, error_rate_pct: 4.5,
        per_endpoint_stats: [{ endpoint: "/pagos", requests: 1482, failures: 121, avg_ms: 486.21, p95_ms: 2310 }],
      },
      alert_summary: {
        total_captured: 3, total_firing: 2, total_resolved: 1, unique_alert_names: ["caida", "lenta"],
        reporter_wait: { expected_alert_names: ["caida"] },
        alerts: [
          { name: "caida", status: "firing", severity: "critical", fingerprint: "a", captured_at: 1, annotations: { summary: "Sin respuesta" } },
          { name: "caida", status: "resolved", severity: "critical", fingerprint: "a", captured_at: 2, annotations: { summary: "Sin respuesta" } },
          { name: "lenta", status: "firing" },
        ],
      },
      verdict: { result: "FAILED", reasons: ["Motor: exit 1", "Hubo alertas"] },
    };
    await open({ [EXECUTE]: failed });
    await choose("Tráfico intensivo en CPU");
    await userEvent.click(submit());
    expect(await screen.findByRole("heading", { name: "Falló" })).toBeInTheDocument();
    for (const text of ["exit 1", "Hubo alertas", "1.482", "4,5 %", "Superado. Límite: 2.000 ms", "El escenario no registró eventos."]) {
      expect(screen.getAllByText(text).length, text).toBeGreaterThan(0);
    }
    expect(screen.getByText("Límite: 5 %")).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "/pagos" })).toBeInTheDocument();
    expect(screen.queryByText("Motor: exit 1")).not.toBeInTheDocument();

    const resolved = screen.getByText("caida").closest("li")!;
    expect(within(resolved).getByText("Resuelta")).toBeInTheDocument();
    expect(within(resolved).getByText("Crítica · Esperada en esta prueba")).toBeInTheDocument();
    expect(within(screen.getByText("lenta").closest("li")!).getByText("Activa")).toBeInTheDocument();

    const copy = vi.fn<(text: string) => Promise<void>>(async () => {}).mockRejectedValueOnce(new Error("sin permiso"));
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { writeText: copy } }));
    await userEvent.click(screen.getByRole("button", { name: "Copiar JSON" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo copiar");
    await userEvent.click(screen.getByRole("button", { name: "Copiar JSON" }));
    expect(await screen.findByRole("button", { name: "Copiado" })).toBeInTheDocument();
    expect(JSON.parse(copy.mock.lastCall![0])).toEqual(failed);
  });
});
