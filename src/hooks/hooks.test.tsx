import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { removeToken } from "@/lib/session/JWTService";
import type { RepositoryDto } from "@/lib/dto/RepositoryDto";
import { connectSse, type ConnectSseOptions } from "@/lib/sseClient.mjs";
import { createQueryWrapper, logIn, stubApi } from "@/test/utils";
import { useAdminPanel } from "./useAdminPanel";
import { useApps } from "./useApps";
import { useGroups } from "./useGroups";
import { useLaboratory } from "./useLaboratory";
import { useProfile } from "./useProfile";
import { useSseStream } from "./useSseStream";
import { useStore } from "./useStore";
import { useTasks } from "./useTasks";
import { useUserId } from "./useUserId";
import { useUsers } from "./useUsers";

const navigation = vi.hoisted(() => ({ push: vi.fn(), search: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigation.push }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("@/lib/sseClient.mjs", () => ({ connectSse: vi.fn(async () => {}) }));

const failure = () => Response.json({ detail: "Falló" }, { status: 500 });

beforeEach(() => {
  navigation.push.mockClear();
  navigation.search = "";
  vi.spyOn(console, "error").mockImplementation(() => {});
  logIn();
});

describe("useAdminPanel", () => {
  const roles = [
    { id: 1, name: "ADMIN", built_in: true },
    { id: 2, name: "Lector", built_in: false },
    { id: 3, name: "Libre", built_in: false },
  ];
  const users = [{ id: 7, roles: [roles[1]] }];

  const open = async (routes: Record<string, unknown> = {}) => {
    const calls = stubApi({ "GET /roles": roles, "GET /users": users, ...routes });
    const showAlert = vi.fn();
    const { result } = renderHook(() => useAdminPanel(showAlert));
    await waitFor(() => expect(result.current.users).toHaveLength(1));
    return { calls, showAlert, result };
  };

  it("solo permite borrar roles propios sin usuarios", async () => {
    const { result } = await open();
    expect([1, 2, 3].map(result.current.canDeleteRole)).toEqual([false, false, true]);
  });

  it("crea roles con nombre nuevo", async () => {
    const { result, calls, showAlert } = await open({ "POST /roles": {} });
    const create = async (name: string) => {
      act(() => result.current.setNewRole(name));
      await act(() => result.current.handleCreateRole());
    };
    await create("  ");
    await create("lector");
    expect(showAlert).toHaveBeenCalledWith(expect.any(String), "warning", "Rol duplicado");
    expect(calls.some(({ request }) => request === "POST /roles")).toBe(false);
    await create(" Nuevo ");
    expect(calls.find(({ request }) => request === "POST /roles")?.body).toEqual({ name: "Nuevo" });
    expect(result.current.newRole).toBe("");
  });

  it("borra un rol y avisa si no se pudo", async () => {
    const { result, showAlert } = await open({ "DELETE /roles/3": {}, "DELETE /roles/2": failure() });
    await act(() => result.current.handleDeleteRole(3));
    await act(() => result.current.handleDeleteRole(2));
    expect(result.current.roles.map((role) => role.id)).toEqual([1, 2]);
    expect(showAlert).toHaveBeenCalledWith("No se pudo eliminar el rol.", "error", "Error");
  });
});

describe("aplicaciones", () => {
  const apps = [{ id: 1, name: "a" }, { id: 2, name: "b" }];

  it("useApps carga, quita y vuelve a pedir", async () => {
    const calls = stubApi({ "GET /apps": apps });
    const { result } = renderHook(() => useApps(), { wrapper: createQueryWrapper() });
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.apps).toHaveLength(2));
    act(() => result.current.removeApp(1));
    await waitFor(() => expect(result.current.apps).toEqual([apps[1]]));
    await act(() => result.current.refreshApps());
    expect(calls).toHaveLength(2);
  });

  it("useApps informa el error", async () => {
    stubApi({ "GET /apps": failure() });
    const { result } = renderHook(() => useApps(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.error).toBe("No se pudieron cargar las aplicaciones"));
  });

  it("useLaboratory abre la aplicación de la URL", async () => {
    navigation.search = "appId=2";
    stubApi({ "GET /apps": apps });
    const { result } = renderHook(() => useLaboratory(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.selectedApp).toEqual(apps[1]));
    expect(result.current).toMatchObject({ selectedAppMode: "edit", popUp: false });
  });

  it("useLaboratory muestra las plantillas si no hay aplicación", async () => {
    stubApi({ "GET /apps": failure() });
    const { result } = renderHook(() => useLaboratory(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.error).toBe("Falló"));
    expect(result.current).toMatchObject({ selectedApp: null, popUp: true });
    act(() => result.current.closePopUp());
    expect(result.current.popUp).toBe(false);
  });
});

const useGroupPage = () => ({ ...useGroups(), ...useTasks(), ...useUsers() });

describe("useGroups, useTasks y useUsers", () => {
  const user = { id: 7, full_name: "Ana" };
  const group = { id: 1, name: "g", user_groups: [{ user }], tasks: [{ id: 5 }] };

  it("carga grupos, integrantes, usuarios y tareas", async () => {
    const calls = stubApi({
      "GET /groups": [group], "GET /groups/1": group, "GET /users": [user], "GET /tasks": [{ id: 3 }],
    });
    const { result } = renderHook(useGroupPage);
    await act(() => result.current.fetchGroups());
    await act(() => result.current.fetchAllUsers());
    await act(() => result.current.fetchTasks());
    await act(async () => expect(await result.current.fetchGroupMembers(1)).toEqual([user]));
    await act(async () => expect(await result.current.fetchGroupMembers(1)).toEqual([user]));
    expect(calls.filter(({ request }) => request === "GET /groups/1")).toHaveLength(1);
    expect(result.current).toMatchObject({
      groups: [group], allUsers: [user], tasks: [{ id: 3 }], groupMembers: [user], groupTasks: [{ id: 5 }],
      loading: false, tasksLoading: false, error: null,
    });
  });

  it("crea y borra grupos y tareas", async () => {
    const data = { name: "g", description: "" };
    stubApi({
      "POST /groups": group, "GET /groups/1": group, "DELETE /groups/1": true,
      "POST /tasks": { id: 3 }, "DELETE /tasks/3": true,
    });
    const { result } = renderHook(useGroupPage);
    await act(async () => { await result.current.createGroup(data); });
    await act(async () => { await result.current.createTask(data); });
    await act(async () => { await result.current.fetchGroup("1"); });
    expect(result.current).toMatchObject({ groups: [group], tasks: [{ id: 3 }], selectedGroup: group });
    await act(() => result.current.deleteGroup("1"));
    await act(() => result.current.deleteTask("3"));
    expect(result.current).toMatchObject({ groups: [], tasks: [], selectedGroup: null });
  });

  it("actualiza el grupo al agregar o quitar integrantes", async () => {
    const calls = stubApi({
      "POST /groups/add_user/": {}, "POST /groups/remove_user/": {}, "GET /groups/1": group,
    });
    const { result } = renderHook(useGroupPage);
    await act(() => result.current.addUserToGroup(7, 1));
    await act(() => result.current.removeUserFromGroup(7, 1));
    expect(calls.map(({ request }) => request)).toEqual([
      "POST /groups/add_user/", "GET /groups/1", "POST /groups/remove_user/", "GET /groups/1",
    ]);
    expect(result.current.selectedGroup).toEqual(group);
  });

  it("informa los errores", async () => {
    stubApi({});
    const { result } = renderHook(useGroupPage);
    await act(async () => expect(await result.current.fetchGroups()).toEqual([]));
    expect(result.current.error).toBe("Error al cargar los grupos");
    await act(async () => expect(await result.current.fetchGroupMembers(1)).toEqual([]));
    expect(result.current.error).toBe("Error al cargar el grupo");
    await act(async () => expect(await result.current.fetchAllUsers()).toEqual([]));
    await act(async () => expect(await result.current.fetchTasks()).toEqual([]));
    for (const [run, message] of [
      [() => result.current.createGroup({ name: "g", description: "" }), "Error al crear el grupo"],
      [() => result.current.addUserToGroup(7, 1), "Error al agregar usuario al grupo"],
      [() => result.current.removeUserFromGroup(7, 1), "Error al eliminar usuario del grupo"],
      [() => result.current.deleteGroup("1"), "Error al eliminar el grupo"],
    ] as const) {
      await act(async () => { await expect(run()).rejects.toThrow(); });
      expect(result.current.error).toBe(message);
    }
  });
});

describe("useProfile", () => {
  it("carga el perfil y lo limpia sin usuario", async () => {
    stubApi({ "GET /users/7": { id: 7 } });
    const { result, rerender } = renderHook(({ id }) => useProfile(id), { initialProps: { id: "7" } });
    await waitFor(() => expect(result.current).toMatchObject({ user: { id: 7 }, loading: false, error: "" }));
    rerender({ id: "" });
    await waitFor(() => expect(result.current).toMatchObject({ user: null, loading: false, error: "" }));
  });

  it("informa el error", async () => {
    stubApi({ "GET /users/7": failure() });
    const { result } = renderHook(() => useProfile("7"));
    await waitFor(() => expect(result.current.error).toBe("No se pudo cargar el perfil del usuario."));
  });
});

describe("useStore", () => {
  const item = (id: number, values: Partial<RepositoryDto> = {}) => ({
    id, name: `App ${id}`, services: "node, mysql", state: "approved", votes: id, downloads: 10 - id,
    favourites: id === 2 ? 9 : 0, is_favourite: id === 2, created_at: `2026-01-0${id}T10:00:00`, ...values,
  });
  const items = [item(1), item(2, { services: "nginx" }), item(3), item(4, { state: "pending" })];

  const open = async (routes: Record<string, unknown> = {}) => {
    stubApi({ "GET /repository": items, ...routes });
    const { result } = renderHook(() => useStore());
    await waitFor(() => expect(result.current.loading).toBe(false));
    return { result, ids: () => result.current.displayedItems.map(({ id }) => id) };
  };

  it("ordena, busca y filtra", async () => {
    const { result, ids } = await open();
    expect(ids()).toEqual([3, 2, 1]);
    act(() => result.current.setSort("downloads"));
    expect(ids()).toEqual([1, 2, 3]);
    act(() => result.current.setSort("favourites"));
    expect(ids()[0]).toBe(2);
    act(() => result.current.setSort("newest"));
    expect(ids()).toEqual([3, 2, 1]);
    act(() => result.current.setOnlyFavourites(true));
    expect(ids()).toEqual([2]);
    act(() => result.current.setOnlyFavourites(false));
    expect(result.current.allDockerImages).toEqual(["mysql", "nginx", "node"]);
    act(() => result.current.setSelectedDockerImages(["node", "mysql"]));
    expect(ids()).toEqual([3, 1]);
    act(() => result.current.setSearchTerm("APP 3"));
    expect(ids()).toEqual([3]);
    act(() => result.current.setSearchTerm(""));
    act(() => result.current.setShowPending(true));
    expect(ids()).toEqual([4]);
  });

  it("actualiza la publicación después de cada acción", async () => {
    const { result } = await open({
      "POST /repository/1/vote_up": item(1, { votes: 50 }),
      "POST /repository/1/vote_down": item(1, { votes: -1 }),
      "POST /repository/1/favourite": item(1, { is_favourite: true }),
      "POST /repository/1/download": item(1, { downloads: 99 }),
    });
    const first = () => result.current.displayedItems.find(({ id }) => id === 1);
    await act(() => result.current.handleVote(1, "up"));
    expect(first()).toMatchObject({ votes: 50 });
    await act(() => result.current.handleVote(1, "down"));
    expect(first()).toMatchObject({ votes: -1 });
    await act(() => result.current.handleToggleFavorite(1));
    expect(first()).toMatchObject({ is_favourite: true });
    await act(() => result.current.handleDownload(1));
    expect(navigation.push).toHaveBeenCalledWith("/laboratory/");
    act(() => result.current.handleViewDetails(1));
    expect(navigation.push).toHaveBeenCalledWith("/store/1");
  });

  it("muestra el voto y el favorito enseguida, y los deshace si fallan", async () => {
    const { result } = await open({
      "POST /repository/1/vote_up": failure(), "POST /repository/1/vote_down": failure(), "POST /repository/1/favourite": failure(),
    });
    const first = () => result.current.displayedItems.find(({ id }) => id === 1);
    for (const [change, expected] of [
      [() => result.current.handleVote(1, "up"), { votes: 2, is_voted_positive: true }],
      [() => result.current.handleVote(1, "down"), { votes: 0, is_voted_negative: true }],
      [() => result.current.handleToggleFavorite(1), { favourites: 1, is_favourite: true }],
    ] as const) {
      let request = Promise.resolve();
      act(() => { request = change(); request.catch(() => {}); });
      expect(first()).toMatchObject(expected);
      await act(async () => { await expect(request).rejects.toThrow("Falló"); });
      expect(first()).toMatchObject({ votes: 1, favourites: 0, is_favourite: false });
    }
  });

  it("volver a votar lo mismo quita el voto", async () => {
    const { result } = await open({
      "GET /repository": [item(1, { votes: 5, is_voted_positive: true })], "POST /repository/1/vote_up": new Promise(() => {}),
    });
    act(() => { void result.current.handleVote(1, "up"); });
    expect(result.current.displayedItems[0]).toMatchObject({ votes: 4, is_voted_positive: false });
  });

  it("modera las publicaciones pendientes", async () => {
    const { result, ids } = await open({
      "POST /repository/4/approve": item(4), "POST /repository/4/reject": {}, "DELETE /repository/1": {},
    });
    expect(result.current.pendingCount).toBe(1);
    await act(() => result.current.handleApprove(4));
    expect(result.current.pendingCount).toBe(0);
    expect(ids()).toContain(4);
    await act(() => result.current.handleDeleteRepository(1));
    expect(ids()).not.toContain(1);
  });

  it("quita las rechazadas y conserva las que no se pudieron aprobar", async () => {
    const { result } = await open({
      "POST /repository/4/approve": failure(), "POST /repository/4/reject": {},
    });
    await act(async () => { await expect(result.current.handleApprove(4)).rejects.toThrow("Falló"); });
    expect(result.current.pendingCount).toBe(1);
    await act(() => result.current.handleReject(4, "no"));
    expect(result.current.pendingCount).toBe(0);
  });

  it("queda vacía si no se pudo cargar", async () => {
    const { ids } = await open({ "GET /repository": failure() });
    expect(ids()).toEqual([]);
  });
});

describe("useUserId", () => {
  it.each([["válido", "a." + btoa('{"user_id":7}') + ".c", "7"], ["ausente", null, ""], ["dañado", "x", ""]])(
    "token %s", (_name, token, expected) => {
      if (token) localStorage.setItem("access_token", token);
      else localStorage.removeItem("access_token");
      expect(renderHook(() => useUserId()).result.current).toBe(expected);
    },
  );
});

describe("useSseStream", () => {
  const connect = vi.mocked(connectSse);
  const options = (): ConnectSseOptions => connect.mock.lastCall![0];

  beforeEach(() => {
    connect.mockReset();
    connect.mockResolvedValue(undefined);
  });

  it("se conecta solo si está habilitado y corta al desmontar", () => {
    const { rerender, unmount } = renderHook(
      ({ enabled }) => useSseStream({ url: "/logs?x=1", event: "logs", enabled, afterId: 3, onEvent: vi.fn() }),
      { initialProps: { enabled: false } },
    );
    expect(connect).not.toHaveBeenCalled();
    rerender({ enabled: true });
    expect(options()).toMatchObject({ events: ["logs"], afterId: 3 });
    expect(options().getUrl()).toBe("http://api.test/api/v1/logs?x=1");
    expect(options().getUrl("a b")).toBe("http://api.test/api/v1/logs?x=1&after_id=a%20b");
    const { signal } = options();
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it("entrega los eventos y vuelve a conectarse si cambia la sesión", () => {
    const handlers = { onEvent: vi.fn(), onServerError: vi.fn(), onConnectionError: vi.fn() };
    renderHook(() => useSseStream({ url: "/s", event: "s", enabled: true, ...handlers }));
    options().onEvent({ event: "s", data: "1" });
    options().onServerError?.(new Error("a"));
    options().onConnectionError?.(new Error("b"));
    Object.values(handlers).forEach((handler) => expect(handler).toHaveBeenCalledOnce());
    expect(options().getUrl("1")).toBe("http://api.test/api/v1/s?after_id=1");

    const { signal } = options();
    let token = "";
    act(() => { token = logIn({ user_id: 8 }); });
    expect(signal.aborted).toBe(true);
    expect(connect).toHaveBeenCalledTimes(2);
    expect(options().getToken()).toBe(token);
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: "otra" })); });
    expect(connect).toHaveBeenCalledTimes(2);
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: "access_token" })); });
    expect(connect).toHaveBeenCalledTimes(3);
  });

  it("no se conecta con la sesión vencida", () => {
    vi.stubGlobal("location", { pathname: "/auth/login", href: "" });
    renderHook(() => useSseStream({ url: "/s", event: "s", enabled: true, onEvent: vi.fn() }));
    const { getToken } = options();
    act(() => removeToken());
    expect(() => getToken()).toThrow("La sesión venció.");
  });
});
