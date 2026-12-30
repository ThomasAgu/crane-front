import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";
import { setToken } from "@/lib/session/JWTService";
import { API_URL } from "@/lib/api/apiClient";

export interface ApiCall {
  request: string;
  body: unknown;
  headers: Record<string, string>;
}

/** Simula la API: cada clave es "MÉTODO /ruta"; un Error rechaza y un Response se devuelve tal cual. */
export function stubApi(routes: Record<string, unknown>): ApiCall[] {
  const calls: ApiCall[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const request = `${init.method} ${url.replace(API_URL, "")}`;
    calls.push({
      request,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      headers: init.headers as Record<string, string>,
    });
    if (!(request in routes)) throw new Error(`Petición sin simular: ${request}`);
    const answer = await routes[request];
    if (answer instanceof Error) throw answer;
    return answer instanceof Response ? answer.clone() : Response.json(answer ?? null);
  }));
  return calls;
}

export function logIn(payload: Record<string, unknown> = { user_id: 7 }) {
  const token = `header.${btoa(JSON.stringify(payload))}.firma`;
  setToken(token, "bearer", new Date(Date.now() + 60_000).toISOString());
  return token;
}

export function createQueryWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function QueryWrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
