import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePermissions } from "@/hooks/usePermissions";
import { connectSse, type ConnectSseOptions } from "@/lib/sseClient.mjs";
import { PermissionsProvider } from "@/provider/PermissionsProvider";
import { logIn, stubApi } from "@/test/utils";
import { NotificationProvider, useNotifications } from "./NotificationContext";

vi.mock("@/lib/sseClient.mjs", () => ({ connectSse: vi.fn(async () => {}) }));

beforeEach(() => {
  vi.mocked(connectSse).mockReset();
  vi.mocked(connectSse).mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("permisos", () => {
  const open = async () => {
    const { result } = renderHook(() => usePermissions(), { wrapper: PermissionsProvider });
    await waitFor(() => expect(result.current.loading).toBe(false));
    return result;
  };

  it("suma los permisos de todos los roles sin repetirlos", async () => {
    logIn({ user_id: 7 });
    const apps = { id: 1, object: "APPS", action: "GET", description: "" };
    stubApi({
      "GET /roles/user/7": [{ id: 1, name: "USER" }, { id: 2, name: "ADMIN" }],
      "GET /roles/1/permissions": [apps],
      "GET /roles/2/permissions": [apps, { ...apps, id: 2, object: "USERS" }],
    });
    const result = await open();
    expect(result.current.permissions).toHaveLength(2);
    expect(result.current.hasPermission("USERS", "GET")).toBe(true);
    expect(result.current.hasPermission("USERS", "POST")).toBe(false);
    expect(result.current.roles.map(({ name }) => name)).toEqual(["USER", "ADMIN"]);
  });

  it("no concede nada sin sesión ni cuando falla la API", async () => {
    const calls = stubApi({});
    expect((await open()).current.permissions).toEqual([]);
    expect(calls).toHaveLength(0);
    logIn();
    const result = await open();
    expect(result.current.hasPermission("APPS", "GET")).toBe(false);
    expect(calls).toHaveLength(1);
  });
});

describe("notificaciones", () => {
  const notification = (id: string, read = false) => ({ id, name: `n${id}`, read_by_user: read });
  const stream = (): ConnectSseOptions => vi.mocked(connectSse).mock.lastCall![0];

  const open = async (routes: Record<string, unknown> = {}) => {
    logIn();
    stubApi({ "GET /notifications": [notification("9", true), notification("10")], ...routes });
    const { result } = renderHook(() => useNotifications(), { wrapper: NotificationProvider });
    await waitFor(() => expect(result.current.notifications).toHaveLength(2));
    return result;
  };

  it("carga el historial y sigue desde la última", async () => {
    const result = await open();
    expect(result.current.unreadCount).toBe(1);
    expect(stream().afterId).toBe("10");
  });

  it("agrega las nuevas una sola vez y descarta las inválidas", async () => {
    const result = await open();
    const send = (data: string) => act(() => stream().onEvent({ event: "notification", data }));
    send(JSON.stringify(notification("11")));
    send(JSON.stringify(notification("11")));
    send("{}");
    send("no es json");
    expect(result.current.notifications.map(({ id }) => id)).toEqual(["11", "9", "10"]);
    stream().onServerError?.(new Error("a"));
    stream().onConnectionError?.(new Error("b"));
  });

  it("marca como leídas y borra", async () => {
    const result = await open({
      "POST /notifications/10/read": {}, "POST /notifications/read-all": {}, "DELETE /notifications/9": {},
    });
    await act(() => result.current.markAsRead("10"));
    expect(result.current.unreadCount).toBe(0);
    act(() => stream().onEvent({ event: "notification", data: JSON.stringify(notification("11")) }));
    await act(() => result.current.markAllAsRead());
    expect(result.current.unreadCount).toBe(0);
    await act(() => result.current.removeNotification("9"));
    expect(result.current.notifications.map(({ id }) => id)).toEqual(["11", "10"]);
  });

  it("no cambia nada si la API falla", async () => {
    const result = await open();
    await act(() => result.current.markAsRead("10"));
    await act(() => result.current.markAllAsRead());
    await act(() => result.current.removeNotification("10"));
    expect(result.current.notifications).toHaveLength(2);
    expect(result.current.unreadCount).toBe(1);
  });

  it("vuelve a cargar al cambiar de sesión", async () => {
    const result = await open();
    stubApi({ "GET /notifications": [notification("1")] });
    act(() => { logIn({ user_id: 8 }); });
    await waitFor(() => expect(result.current.notifications.map(({ id }) => id)).toEqual(["1"]));
    stubApi({});
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: "access_token" })); });
    await waitFor(() => expect(result.current.notifications).toEqual([]));
  });

  it("exige el proveedor", () => {
    expect(() => renderHook(() => useNotifications())).toThrow("NotificationProvider");
  });
});
