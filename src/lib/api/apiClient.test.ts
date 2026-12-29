import { afterEach, describe, expect, it, test, vi } from "vitest";
import { getToken, isTokenExpired, setToken } from "@/app/services/JWTService";
import { logIn, stubApi } from "@/test/utils";
import apiRequest, { BackendUnavailableError } from "./apiClient";

const json = (value: unknown, status: number) => Response.json(value, { status });
const stubLocation = (pathname: string) => {
  const location = { pathname, href: pathname };
  vi.stubGlobal("location", location);
  return location;
};

afterEach(() => {
  vi.useRealTimers();
});

describe("sesión", () => {
  it("envía el token y el cuerpo", async () => {
    const token = logIn();
    const calls = stubApi({ "POST /apps": { id: 1 } });
    await expect(apiRequest("/apps", "POST", { name: "demo" })).resolves.toEqual({ id: 1 });
    expect(calls[0].body).toEqual({ name: "demo" });
    expect(calls[0].headers).toEqual({
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    });
  });

  it("no usa el token en las peticiones públicas", async () => {
    logIn();
    const calls = stubApi({ "GET /health": { status: "ok" } });
    await apiRequest("/health", "GET", undefined, false);
    expect(calls[0].headers).not.toHaveProperty("Authorization");
  });

  it.each([["sin sesión", null], ["con la sesión vencida", "2020-01-01T00:00:00Z"]])(
    "no llama a la API %s",
    async (_name, expiration) => {
      const location = stubLocation("/home");
      if (expiration) setToken("token", "bearer", expiration);
      const calls = stubApi({});
      await expect(apiRequest("/apps")).rejects.toThrow("La sesión ha expirado.");
      expect(calls).toHaveLength(0);
      expect(location.href).toBe("/auth/login");
      expect(isTokenExpired()).toBe(true);
      expect(() => getToken()).toThrow();
    },
  );

  it("cierra la sesión cuando la API responde 401", async () => {
    const location = stubLocation("/home");
    logIn();
    stubApi({ "GET /apps": json({}, 401) });
    await expect(apiRequest("/apps")).rejects.toThrow("Sesión no autorizada");
    expect(location.href).toBe("/auth/login");
    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it("no recarga la página de login", async () => {
    const location = stubLocation("/auth/login");
    location.href = "sin cambios";
    await expect(apiRequest("/apps")).rejects.toThrow("La sesión ha expirado.");
    expect(location.href).toBe("sin cambios");
  });
});

describe("errores", () => {
  test.each<[string, Response, string]>([
    ["texto en detail", json({ detail: "Ya existe" }, 400), "Ya existe"],
    ["errores de validación", json({ detail: [{ msg: "a" }, { msg: "b" }, null] }, 422), "a; b"],
    ["objeto desconocido", json({ codigo: 3 }, 500), '{"codigo":3}'],
    ["lista vacía", json([], 500), "Error 500: /x"],
    ["texto vacío", json(" ", 500), "Error 500: /x"],
    ["respuesta que no es JSON", new Response("<html>", { status: 502 }), "Error 502: /x"],
    ["401 de una petición pública", json({ detail: "Invalid credentials" }, 401), "Invalid credentials"],
  ])("muestra %s", async (_name, response, message) => {
    stubApi({ "GET /x": response });
    await expect(apiRequest("/x", "GET", undefined, false)).rejects.toThrow(message);
  });

  it("distingue cuando el backend no está disponible", async () => {
    stubApi({ "GET /x": new TypeError("Failed to fetch") });
    await expect(apiRequest("/x", "GET", undefined, false)).rejects.toBeInstanceOf(BackendUnavailableError);
  });

  it("cancela la petición al superar el tiempo límite", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn((_url: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new Error("abortada")));
      })));
    const result = expect(apiRequest("/x", "GET", undefined, false, 1000)).rejects.toThrow("tiempo límite");
    await vi.advanceTimersByTimeAsync(1000);
    await result;
  });
});
