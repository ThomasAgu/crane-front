// Clase para manejar las peticiones a la API, incluyendo el manejo de JWT y expiración de sesión.
import { getToken, isTokenExpired, removeToken } from "@/app/services/JWTService";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export class BackendUnavailableError extends Error {
  constructor() {
    super("No se pudo conectar con el backend de CRANE.");
    this.name = "BackendUnavailableError";
  }
}

type HttpMethod = "GET" | "POST" | "DELETE" | "PUT" | "PATCH";

function formatApiError(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value;

  if (Array.isArray(value)) {
    const messages = value
      .map(formatApiError)
      .filter((message): message is string => Boolean(message));
    return messages.length ? messages.join("; ") : undefined;
  }

  if (value && typeof value === "object") {
    const error = value as Record<string, unknown>;
    for (const key of ["message", "msg", "detail", "error"]) {
      const message = formatApiError(error[key]);
      if (message) return message;
    }

    return JSON.stringify(value);
  }

  return undefined;
}

export function handleLogout(): void {
  removeToken();
  if (typeof window !== "undefined" && window.location.pathname !== "/auth/login") {
    window.location.href = "/auth/login";
  }
}

async function apiRequest<T>(
  endpoint: string,
  method: HttpMethod = "GET",
  body?: unknown,
  auth: boolean = true,
  timeoutMs?: number
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (auth) {
    if (isTokenExpired()) {
      handleLogout();
      throw new Error("La sesión ha expirado.");
    }

    const token = getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  const controller = timeoutMs ? new AbortController() : undefined;
  let timedOut = false;
  const timeout = timeoutMs
    ? setTimeout(() => {
        timedOut = true;
        controller?.abort();
      }, timeoutMs)
    : undefined;

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller?.signal,
    });

    if (response.status === 401 && auth) {
      handleLogout();
      throw new Error("Sesión no autorizada o expirada.");
    }

    if (!response.ok) {
      const errorData: unknown = await response.json().catch(() => null);
      const errorMessage = formatApiError(errorData) ?? `Error ${response.status}: ${endpoint}`;
      throw new Error(errorMessage);
    }

    return await response.json();
  } catch (error) {
    if (timedOut) {
      throw new Error("La solicitud tardó demasiado y superó el tiempo límite.");
    }
    if (error instanceof TypeError) throw new BackendUnavailableError();
    throw error;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export default apiRequest;
