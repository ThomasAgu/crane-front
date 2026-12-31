/** Abre cada página con la API simulada: detecta imports rotos y pantallas que no llegan a mostrarse. */
import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { logIn, stubApi } from "@/test/utils";
import { Providers } from "@/context/providers";
import SignUpPage from "./auth/singup/page";
import DocsPage from "./docs/page";
import GroupPage from "./groups/[id]/page";
import GroupsPage from "./groups/page";
import AppPage from "./home/[id]/page";
import { editorService } from "@/lib/editor/EditorService";
import { connectSse } from "@/lib/sseClient.mjs";
import HomePage from "./home/page";
import LaboratoryPage from "./laboratory/page";
import UserProfilePage from "./profile/[id]/page";
import ProfilePage from "./profile/page";
import StoreItemPage from "./store/[id]/page";
import StorePage from "./store/page";
import UsersPage from "./users/page";

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  back: vi.fn(),
  params: {} as Record<string, string>,
  search: "",
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigation.push, back: navigation.back }),
  useParams: () => navigation.params,
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("@/lib/sseClient.mjs", () => ({ connectSse: vi.fn(async () => {}) }));

const date = "2026-01-01T10:00:00Z";
const user = {
  id: 7, full_name: "Ana Prueba", email: "ana@example.com", username: "ana", is_active: true,
  roles: [{ id: 1, name: "ADMIN", built_in: true }],
};
const alert = {
  id: 1, app_id: 1, alert: "CaidaPropia", expr: "up == 0", for_time: "1m", severity: "critical",
  summary: "Sin respuesta", description: "d", firing_action: "do_nothing", resolved_action: "do_nothing",
};
const app = {
  id: 1, name: "tienda", status: "Running", user_id: 7, is_template: false, is_uploaded: false,
  created_at: date, updated_at: date, min_scale: 1, current_scale: 1, max_scale: 2,
  environment: { MODO: "prueba" }, repository_state: "rejected", alerts: [alert],
  hosts: [{ name: "web", type: "service", container_port: "80/tcp", url: "http://localhost:8080/" }],
  operation_feedback: [
    { status: "success", message: "Todo en marcha" }, { status: "rejected", message: "Falta describirla" },
  ],
  services: [
    {
      name: "web", image: "nginx", ports: ["8080:80"], environment: { CLAVE: "1" }, labels: ["a=b"],
      networks: [{ name: "interna" }], volumes: [{ path: "/:/data" }],
      resources: { limits: { cpus: "0.5", memory: "256M" }, max: { cpus: "1" } },
      startup_scripts: [{ name: "init.sh", content: "echo hola", type: "sh" }],
    },
    { name: "base", image: "mysql", networks: [{ name: "interna" }] },
  ],
};
const template = { ...app, id: 2, name: "plantilla-propia", is_template: true, status: "Stopped" };
const repository = {
  id: 5, name: "catalogo", description: "Catálogo de ejemplo", services: "nginx, mysql", downloads: 3,
  favourites: 1, is_favourite: false, state: "approved", is_voted_positive: false, is_voted_negative: false,
  votes: 2, user_id: 7, app_id: 1, is_template: false, created_at: date, updated_at: date,
};
const task = { id: 3, name: "tp-inicial", description: "Primera entrega" };
const group = {
  id: 4, name: "redes", description: "Curso de redes", created_by: 7, created_at: date, updated_at: date,
  user_groups: [{ user_id: 7, group_id: 4, role_id: 4, user }],
  tasks: [{ id: 9, group_id: 4, publish_date: date, deliver_date: date, task }],
};
const point = {
  timestamp: date, container: "web", container_id: "c1", container_name: "tienda-1-web-1",
  cpu_percentage: 12, memory_percentage: 30, memory_used_mb: 10, memory_limit_mb: 100,
  net_upload_mb: 1, net_download_mb: 2, block_read_mb: 3, block_write_mb: 4,
};
const firing = {
  id: 1, alert_name: "container_down", status: "firing", severity: "critical", summary: "Caído",
  description: null, labels: {}, timestamp: date,
};
const permissions = [
  "APPS", "REPOSITORY", "REPOSITORYMODERATOR", "PERMISSIONS", "GROUPS", "TASKS", "USERS", "ROLES",
].flatMap((object, index) => ["GET", "POST", "DELETE"].map((action, offset) => ({
  id: index * 3 + offset, object, action, description: `${action} ${object}`,
})));

const api = {
  "GET /health": { status: "ok" },
  "GET /notifications": [{ id: "1", name: "Aviso nuevo", description: "d", read_by_user: false, created_at: date }],
  "GET /roles/user/7": user.roles,
  "GET /roles/1/permissions": permissions,
  "GET /roles/2/permissions": [permissions[0]],
  "GET /roles": [...user.roles, { id: 2, name: "LECTOR", built_in: false }],
  "GET /permissions": permissions,
  "GET /users": [user],
  "GET /users/7": { ...user, groups: [group], repositories: [repository] },
  "GET /apps": [app, template],
  "GET /apps/1": app,
  "POST /apps/1/logs": "linea uno\nlinea dos",
  "POST /apps/1/stats": [{ ...point, net_upload: 1, net_download: 1, block_read: 1, block_write: 1, memory_used: 1, memory_limit: 2 }],
  "GET /action": [{ id: 2, name: "notify_owner", description: "Avisar al dueño" }, { id: 1, name: "do_nothing", description: "Solo registrar la alerta" }],
  "GET /alert/1": [alert],
  "GET /reports/1/stats?time_range=1h": {
    app_id: 1, time_range: "1h", generated_at: date, data_points: [point],
    summary: { [point.container_name]: { avg_cpu: 12, max_cpu: 20, min_cpu: 1, avg_memory: 30, max_memory: 40, min_memory: 5 } },
  },
  "GET /reports/1/alerts?time_range=1h": {
    app_id: 1, time_range: "1h", generated_at: date, alerts: [firing], summary: { total: 1, firing: 1, resolved: 0 },
  },
  "GET /reports/1/alerts/active": { app_id: 1, active_alerts: [firing], count: 1 },
  "GET /scenario/": [{ id: 1, name: "Latencia", description: "Agrega demora", category: "chaos", function_name: "induce_latency" }],
  "GET /repository": [repository, { ...repository, id: 6, name: "en-revision", state: "pending" }],
  "GET /repository/5": repository,
  "GET /repository/5/app": { ...app, environment: { MODO: "••••••" } },
  "GET /groups": [group],
  "GET /groups/4": group,
  "GET /tasks": [task],
};

const open = (page: ReactNode, routes: Record<string, unknown> = {}) => {
  const calls = stubApi({ ...api, ...routes });
  render(<Providers>{page}</Providers>);
  return calls;
};

class ObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  navigation.push.mockClear();
  navigation.params = {};
  navigation.search = "";
  vi.stubGlobal("ResizeObserver", ObserverStub);
  vi.stubGlobal("IntersectionObserver", ObserverStub);
  vi.stubGlobal("DOMMatrixReadOnly", class { m22 = 1; });
  logIn({ user_id: 7 });
});

describe("páginas", () => {
  it("registro", () => {
    open(<SignUpPage />);
    expect(screen.getByRole("button", { name: "Crear cuenta" })).toBeInTheDocument();
  });

  it("documentación con los textos del repositorio", () => {
    open(<DocsPage />);
    expect(screen.getByText(/Bienvenido a tu Panel de Control/)).toBeInTheDocument();
    expect(screen.queryByText(/No se encontró el archivo/)).not.toBeInTheDocument();
  });

  it("menú con las secciones permitidas y las notificaciones", async () => {
    open(<HomePage />);
    for (const name of ["Laboratorio", "Repositorio", "Administración", "Grupos"]) {
      expect(await screen.findByAltText(name)).toBeInTheDocument();
    }
  });

  it("inicio con aplicaciones y plantillas", async () => {
    open(<HomePage />);
    expect(await screen.findByRole("heading", { name: "tienda" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Aplicaciones" })).toBeInTheDocument();
  });

  it("inicio: ejecuta las acciones de una aplicación y explica los errores", async () => {
    const failed = Response.json({ detail: "Container 'web' is exited." }, { status: 422 });
    const calls = open(<HomePage />, {
      "GET /apps": [app],
      "POST /apps/1/scale": {}, "POST /apps/1/restart": {}, "POST /apps/1/stop": {}, "POST /apps/1/start": failed,
    });
    for (const [name, message] of [
      ["Escalar", "se escaló"], ["Reiniciar", "se reinició"], ["Detener", "se detuvo"],
      ["Iniciar", "is exited"],
    ]) {
      await userEvent.click(await screen.findByRole("button", { name }));
      expect(await screen.findByText(new RegExp(message))).toBeInTheDocument();
    }
    expect(screen.queryByLabelText("Cargando")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Iniciar" })).toBeInTheDocument();
    expect(calls.filter(({ request }) => request.startsWith("POST /apps/1/"))).toHaveLength(4);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("inicio: publicar avisa qué se comparte", async () => {
    const calls = open(<HomePage />, { "GET /apps": [app], "POST /repository": repository });
    await userEvent.click(await screen.findByTitle("Subir al repositorio"));
    expect(screen.getByText(/revisá que no tengan contraseñas/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Subir aplicación" }));
    await waitFor(() => expect(calls.some(({ request }) => request === "POST /repository")).toBe(true));
  });

  it("inicio: confirma que se eliminó una aplicación", async () => {
    open(<HomePage />, { "GET /apps": [app], "DELETE /apps/1": {} });
    await userEvent.click(await screen.findByRole("button", { name: "Borrar" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("La aplicación se eliminó.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("heading", { name: "tienda" })).not.toBeInTheDocument());
    expect(screen.getByText("La aplicación se eliminó.")).toBeInTheDocument();
  });

  it.each([
    ["el motivo que da la API", Response.json({ detail: "No se pudieron eliminar los contenedores." }, { status: 500 }), "No se pudieron eliminar los contenedores."],
    ["que no hay conexión", new TypeError("fetch"), "No se pudo conectar con el backend de CRANE."],
  ])("inicio: si no se puede borrar una aplicación explica %s", async (_name, answer, message) => {
    open(<HomePage />, { "GET /apps": [app], "DELETE /apps/1": answer });
    await userEvent.click(await screen.findByRole("button", { name: "Borrar" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/subida al repositorio/)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "tienda" })).toBeInTheDocument();
  });

  it("inicio: una aplicación aislada se puede reconectar", async () => {
    const calls = open(<HomePage />, { "GET /apps": [{ ...app, status: "Isolated" }], "POST /apps/1/start": {} });
    expect(await screen.findByText("Aislada")).toBeInTheDocument();
    for (const name of ["Detener", "Reiniciar", "Escalar", "Iniciar"]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reconectar" }));
    expect(await screen.findByText("La aplicación volvió a la red.")).toBeInTheDocument();
    expect(calls.some(({ request }) => request === "POST /apps/1/start")).toBe(true);
    expect(screen.getByText("Activo")).toBeInTheDocument();
  });

  it("inicio sin aplicaciones", async () => {
    open(<HomePage />, { "GET /apps": [] });
    await waitFor(() => expect(screen.queryByLabelText("Cargando")).not.toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: "Aplicaciones" })).not.toBeInTheDocument();
  });

  it("repositorio, con las propuestas pendientes para moderar", async () => {
    open(<StorePage />);
    expect(await screen.findByText("catalogo")).toBeInTheDocument();
    expect(screen.queryByText("en-revision")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Tecnologías/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: "nginx" }));
    await userEvent.click(await screen.findByRole("button", { name: /pendientes/i }));
    expect(screen.getByText("en-revision")).toBeInTheDocument();
  });

  it("repositorio: acciones de una publicación", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const calls = open(<StorePage />, { "POST /repository/5/favourite": { ...repository, is_favourite: true, favourites: 2 }, "DELETE /repository/5": {} });
    await userEvent.click(await screen.findByRole("button", { name: "Mis favoritos" }));
    expect(screen.getByText("Todavía no guardaste favoritos")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Quitar los filtros" }));
    const save = screen.getByRole("button", { name: /^Guardar catalogo en favoritos/ });
    await userEvent.click(save);
    await waitFor(() => expect(save).toHaveAccessibleName(/2 en total/));
    expect(save).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Votar a favor" }));
    expect(await screen.findByText("No se pudo guardar tu voto")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Descargar catalogo" }));
    expect(await screen.findByText("No se pudo descargar la publicación")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Más acciones para catalogo" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Eliminar del repositorio" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("Repositorio eliminado")).toBeInTheDocument();
    expect(calls.some(({ request }) => request === "DELETE /repository/5")).toBe(true);
    expect(screen.queryByText("catalogo")).not.toBeInTheDocument();
  });

  it("detalle de una publicación pendiente", async () => {
    navigation.params = { id: "5" };
    open(<StoreItemPage />, { "GET /repository/5": { ...repository, state: "pending" } });
    expect(await screen.findByRole("heading", { name: "tienda" })).toBeInTheDocument();
    expect(screen.getByText("Catálogo de ejemplo")).toBeInTheDocument();
    expect(screen.getAllByText("CaidaPropia").length).toBeGreaterThan(0);
    expect(await screen.findAllByText("Solo registrar la alerta")).toHaveLength(2);
    await userEvent.click(await screen.findByRole("button", { name: "Rechazar" }));
    expect(screen.getAllByText(/catalogo/).length).toBeGreaterThan(0);
  });

  it("detalle de una publicación ajena, sin los valores del entorno", async () => {
    navigation.params = { id: "5" };
    const calls = open(<StoreItemPage />, { "GET /apps/1": Response.json({ detail: "App not found" }, { status: 404 }) });
    expect(await screen.findByRole("heading", { name: "tienda" })).toBeInTheDocument();
    expect(screen.getByText("MODO")).toBeInTheDocument();
    expect(screen.getByText(/valores.*ocultos/i)).toBeInTheDocument();
    expect(calls.some(({ request }) => request === "GET /apps/1")).toBe(false);
  });

  it("detalle de una publicación mientras carga", () => {
    navigation.params = { id: "5" };
    open(<StoreItemPage />);
    expect(screen.getByText("Cargando la publicación…")).toBeInTheDocument();
  });

  it("grupos y tareas", async () => {
    open(<GroupsPage />);
    expect(await screen.findByText("Curso de redes")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Crear grupo" }));
    await userEvent.click(screen.getByRole("button", { name: /^Tareas/ }));
    expect(screen.getByText("tp-inicial")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Crear tarea" }));
  });

  it("grupos y tareas: sin permiso no ofrece crearlos", async () => {
    open(<GroupsPage />, {
      "GET /roles/1/permissions": permissions.filter(({ action }) => action === "GET"), "GET /groups": [], "GET /tasks": [],
    });
    expect(await screen.findByText("Aún no hay grupos")).toBeInTheDocument();
    expect(await screen.findByAltText("Grupos")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Crear grupo" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Tareas/ }));
    expect(screen.getByText("Las tareas que te asignan están dentro de cada grupo.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Crear tarea" })).not.toBeInTheDocument();
  });

  it("crea y elimina grupos y tareas, y lo confirma", async () => {
    open(<GroupsPage />, {
      "POST /groups": { ...group, id: 5, name: "nuevo" }, "DELETE /groups/4": {}, "POST /tasks": { id: 9, name: "tp-final" }, "DELETE /tasks/3": {},
    });
    await screen.findByText("Curso de redes");
    for (const [tab, create, name, created, remove, removed] of [
      [/^Grupos/, "Crear grupo", "Nombre del grupo", "El grupo se creó correctamente.", /^Eliminar grupo redes/, "El grupo se eliminó."],
      [/^Tareas/, "Crear tarea", "Nombre de la tarea", "La tarea se creó correctamente", /^Eliminar tarea tp-inicial/, "La tarea se eliminó."],
    ] as const) {
      await userEvent.click(screen.getByRole("button", { name: tab }));
      await userEvent.click(screen.getByRole("button", { name: create }));
      const dialog = within(screen.getByRole("dialog"));
      await userEvent.type(dialog.getByRole("textbox", { name }), "nuevo");
      await userEvent.type(dialog.getByRole("textbox", { name: /^Descripción/ }), "texto");
      await userEvent.click(dialog.getByRole("button", { name: create }));
      expect(await screen.findByText(created)).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: remove }));
      await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Eliminar" }));
      expect(await screen.findByText(removed)).toBeInTheDocument();
    }
  });

  it("detalle de un grupo", async () => {
    navigation.params = { id: "4" };
    open(<GroupPage />);
    expect(await screen.findByRole("heading", { name: "redes" })).toBeInTheDocument();
    expect(screen.getByText("tp-inicial")).toBeInTheDocument();
  });

  it("perfil propio y ajeno", async () => {
    open(<ProfilePage />);
    expect((await screen.findAllByText("Ana Prueba")).length).toBeGreaterThan(0);
    navigation.params = { id: "7" };
    open(<UserProfilePage />);
    await waitFor(() => expect(screen.getAllByText("ana@example.com").length).toBeGreaterThan(1));
  });

  it("perfil con el estado de cada publicación", async () => {
    open(<ProfilePage />, {
      "GET /users/7": {
        ...user, groups: [],
        repositories: ["approved", "pending", "rejected"].map((state, id) => ({ ...repository, id, state })),
      },
    });
    for (const label of ["Publicado", "Pendiente", "Rechazado"]) expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it("administración: busca usuarios y filtra por rol", async () => {
    open(<UsersPage />, { "GET /users": [user, { ...user, id: 8, full_name: "Beto", email: "beto@example.com", roles: [{ id: 2, name: "LECTOR", built_in: false }] }] });
    expect(await screen.findByText("ana@example.com")).toBeInTheDocument();
    await userEvent.type(screen.getByRole("searchbox", { name: "Buscar usuarios" }), "BET");
    expect(screen.queryByText("ana@example.com")).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Filtrar por rol" }), "ADMIN");
    expect(screen.getByText("Ningún usuario coincide con la búsqueda")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Quitar los filtros" }));
    expect(screen.getByText("ana@example.com")).toBeInTheDocument();
    expect(screen.getByText("beto@example.com")).toBeInTheDocument();
  });

  it("administración: crea y elimina roles", async () => {
    const calls = open(<UsersPage />, { "POST /roles": {}, "DELETE /roles/2": {} });
    await userEvent.click(await screen.findByRole("tab", { name: /^Roles/ }));
    expect(screen.getByRole("button", { name: "Crear rol" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Eliminar el rol ADMIN" })).not.toBeInTheDocument();
    await userEvent.type(screen.getByRole("textbox", { name: "Nombre del nuevo rol" }), "Tutor{Enter}");
    expect(await screen.findByText("El rol se creó correctamente.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Eliminar el rol LECTOR" }));
    expect(calls.some(({ request }) => request === "DELETE /roles/2")).toBe(false);
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Eliminar" }));
    expect(await screen.findByText("El rol se eliminó.")).toBeInTheDocument();
    expect(screen.queryByText("LECTOR")).not.toBeInTheDocument();
  });

  it("administración: cambia permisos y avisa que falta aplicarlos", async () => {
    const calls = open(<UsersPage />, { "POST /roles/2/permissions/1": {}, "POST /permissions": {} });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await userEvent.click(await screen.findByRole("tab", { name: /^Roles/ }));
    await userEvent.click(screen.getByRole("button", { name: "Ver permisos de LECTOR" }));
    const view = await screen.findByRole("checkbox", { name: /^Aplicaciones, ver/ });
    const create = screen.getByRole("checkbox", { name: /^Aplicaciones, crear/ });
    expect(view).toBeChecked();
    expect(create).not.toBeChecked();
    await userEvent.click(create);
    expect(await screen.findByText("Guardaste cambios que todavía no se aplican.")).toBeInTheDocument();
    expect(create).toBeChecked();
    await userEvent.click(view);
    expect(await screen.findByText("No se pudo quitar el permiso")).toBeInTheDocument();
    expect(view).toBeChecked();
    await userEvent.click(screen.getByRole("tab", { name: /^Usuarios/ }));
    await userEvent.click(screen.getByRole("button", { name: "Ir a Permisos" }));
    await userEvent.click(await screen.findByRole("button", { name: "Aplicar cambios" }));
    expect(await screen.findByText("Los permisos ya están en uso.")).toBeInTheDocument();
    expect(screen.queryByText(/todavía no se aplican/)).not.toBeInTheDocument();
    expect(calls.filter(({ request }) => request === "POST /permissions")).toHaveLength(1);
  });

  it("administración: a ADMIN no se le quitan permisos", async () => {
    open(<UsersPage />);
    await userEvent.click(await screen.findByRole("tab", { name: "Permisos" }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Rol" }), "ADMIN");
    for (const box of await screen.findAllByRole("checkbox")) expect(box).toBeDisabled();
  });
});

describe("si falla la API, lo dice y permite reintentar", () => {
  const failed = () => Response.json({ detail: "Sin conexión" }, { status: 500 });
  beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });

  it.each<[string, () => ReactNode, string, string, string, string]>([
    ["inicio", () => <HomePage />, "GET /apps", "No se pudieron cargar las aplicaciones", "Todavía no", "tienda"],
    ["repositorio", () => <StorePage />, "GET /repository", "No se pudo cargar el repositorio.", "Todavía no", "catalogo"],
    ["grupos", () => <GroupsPage />, "GET /groups", "No se pudieron cargar los grupos.", "Aún no hay grupos", "redes"],
    ["administración", () => <UsersPage />, "GET /users", "No se pudieron cargar los usuarios y roles.", "ana@", "ana@example.com"],
    ["perfil", () => <ProfilePage />, "GET /users/7", "No se pudo cargar el perfil del usuario.", "Perfil no disponible", "ana@example.com"],
    ["publicación", () => <StoreItemPage />, "GET /repository/5", "No se pudo cargar el detalle del repositorio.", "Detalle no disponible", "Catálogo de ejemplo"],
    ["grupo", () => <GroupPage />, "GET /groups/4", "Error al cargar el grupo", "Grupo no encontrado", "tp-inicial"],
  ])("%s", async (name, page, request, message, empty, content) => {
    navigation.params = { id: name === "grupo" ? "4" : "5" };
    open(page(), { [request]: failed() });
    expect(await screen.findByRole("heading", { name: message }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(empty))).not.toBeInTheDocument();
    stubApi(api);
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect((await screen.findAllByText(content)).length).toBeGreaterThan(0);
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });

  it("tareas", async () => {
    open(<GroupsPage />, { "GET /tasks": failed() });
    await userEvent.click(await screen.findByRole("button", { name: /^Tareas/ }));
    expect(await screen.findByText("No se pudieron cargar las tareas.")).toBeInTheDocument();
    expect(screen.queryByText("Aún no hay tareas")).not.toBeInTheDocument();
  });

  it("permisos de un rol, sin dejar los del rol anterior", async () => {
    open(<UsersPage />, { "GET /roles/2/permissions": failed() });
    await userEvent.click(await screen.findByRole("tab", { name: "Permisos" }));
    const role = screen.getByRole("combobox", { name: "Rol" });
    await userEvent.selectOptions(role, "ADMIN");
    expect((await screen.findAllByRole("checkbox")).length).toBeGreaterThan(0);
    await userEvent.selectOptions(role, "LECTOR");
    expect(await screen.findByText("No se pudieron cargar los permisos.")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("aprobar una publicación desde la lista y desde su detalle", async () => {
    navigation.params = { id: "5" };
    const pending = { ...repository, state: "pending" };
    const routes = { "GET /repository/5": pending, "GET /repository": [pending], "POST /repository/5/approve": failed() };
    const { unmount } = (stubApi({ ...api, ...routes }), render(<Providers><StoreItemPage /></Providers>));
    await userEvent.click(await screen.findByRole("button", { name: "Aprobar" }));
    expect(await screen.findByText("No se pudo aprobar la publicación")).toBeInTheDocument();
    expect(screen.getByText("Catálogo de ejemplo")).toBeInTheDocument();
    unmount();
    open(<StorePage />, routes);
    await userEvent.click(await screen.findByRole("button", { name: /pendientes/i }));
    await userEvent.click(await screen.findByRole("button", { name: "Aprobar" }));
    expect(await screen.findByText("No se pudo aprobar la publicación")).toBeInTheDocument();
    expect(screen.getByText("catalogo")).toBeInTheDocument();
  });

  it("logs, alertas y estadísticas de una app", async () => {
    navigation.params = { id: "1" };
    navigation.search = "status=Running";
    open(<AppPage />, {
      "POST /apps/1/logs": failed(), "GET /alert/1": failed(), "GET /reports/1/stats?time_range=1h": failed(), "POST /apps/1/stats": failed(),
    });
    for (const [tab, message] of [
      ["Logs", "No se pudieron cargar los logs."], ["Alertas", "No se pudieron cargar las alertas."],
      ["Estadísticas", "No se pudieron cargar las estadísticas."],
    ]) {
      await userEvent.click(await screen.findByRole("button", { name: tab }));
      expect(await screen.findByText(message, {}, { timeout: 3000 })).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole("button", { name: /tiempo real/i }));
    expect(await screen.findByText("No se pudieron cargar las estadísticas.", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText("La aplicación no está ejecutándose")).not.toBeInTheDocument();
  });
});

describe("alertas en vivo", () => {
  it("se agregan a las estadísticas históricas", async () => {
    navigation.params = { id: "1" };
    navigation.search = "status=Stopped";
    const alert = { id: 90, app_id: 1, alert_name: "caida-en-vivo", status: "firing", severity: "critical", timestamp: date, labels: {} };
    vi.mocked(connectSse).mockImplementation(async ({ getUrl, onEvent }) => {
      if (getUrl().includes("/alerts/stream")) onEvent({ event: "alert", id: "90", data: JSON.stringify(alert) });
    });
    open(<AppPage />, {
      "GET /reports/1/alerts?time_range=1h": { app_id: 1, time_range: "1h", generated_at: date, alerts: [], summary: { total: 0, firing: 0, resolved: 0 } },
    });
    await userEvent.click(await screen.findByRole("button", { name: "Estadísticas" }));
    expect(await screen.findByRole("heading", { name: "caida-en-vivo" })).toBeInTheDocument();
  });
});

describe("si no hay datos, lo explica", () => {
  it("repositorio: distingue una búsqueda sin resultados", async () => {
    open(<StorePage />);
    await userEvent.type(await screen.findByLabelText("Buscar aplicación por nombre"), "zzz");
    await userEvent.click(await screen.findByRole("button", { name: "Quitar los filtros" }));
    expect(screen.getByText("catalogo")).toBeInTheDocument();
  });

  it("repositorio: vacío y sin pendientes", async () => {
    open(<StorePage />, { "GET /repository": [] });
    expect(await screen.findByText("Todavía no hay publicaciones")).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: /pendientes/i }));
    expect(screen.getByText("No hay solicitudes pendientes de revisión")).toBeInTheDocument();
  });

  it("estadísticas sin mediciones, en vez de ceros", async () => {
    navigation.params = { id: "1" };
    navigation.search = "status=Running";
    open(<AppPage />, { "GET /reports/1/stats?time_range=1h": { app_id: 1, time_range: "1h", generated_at: date, data_points: [], summary: {} } });
    await userEvent.click(await screen.findByRole("button", { name: "Estadísticas" }));
    expect(await screen.findByText("Sin mediciones en este período")).toBeInTheDocument();
    expect(screen.queryByText("0.00%")).not.toBeInTheDocument();
  });
});

describe("detalle de una aplicación", () => {
  beforeEach(() => {
    navigation.params = { id: "1" };
    navigation.search = "status=Running";
  });

  it("muestra la configuración y el resultado de la última operación", async () => {
    open(<AppPage />);
    expect(await screen.findByRole("heading", { name: "tienda" })).toBeInTheDocument();
    expect(screen.getByText("Compilación: exitosa")).toBeInTheDocument();
    expect(screen.getByText("Falta describirla")).toBeInTheDocument();
    expect(screen.getByText("Servicios (2)")).toBeInTheDocument();
    expect(screen.getAllByText(/MODO/).length).toBeGreaterThan(0);
  });

  it("muestra estadísticas históricas y en tiempo real", async () => {
    open(<AppPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Estadísticas" }));
    expect(await screen.findByText("Estadísticas históricas")).toBeInTheDocument();
    expect((await screen.findAllByText("12.00%")).length).toBeGreaterThan(0);
    expect((await screen.findAllByText(/container_down/)).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole("button", { name: /tiempo real|realtime|vivo/i }));
    expect(await screen.findByText("Estadísticas en tiempo real")).toBeInTheDocument();
  });

  it("avisa si no se pudo cargar y permite reintentar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    open(<AppPage />, { "GET /apps/1": Response.json({ detail: "App not found" }, { status: 404 }) });
    expect(await screen.findByRole("alert")).toHaveTextContent("App not found");
    expect(screen.queryByLabelText("Cargando")).not.toBeInTheDocument();
    stubApi(api);
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("heading", { name: "tienda" })).toBeInTheDocument();
    expect(screen.queryByText("App not found")).not.toBeInTheDocument();
  });

  it("aislada: ofrece reconectarla, y sus logs siguen en vivo", async () => {
    navigation.search = "status=Isolated";
    open(<AppPage />, { "POST /apps/1/start": {} });
    expect(await screen.findAllByText("Aislada")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Escalar" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Logs" }));
    expect(screen.getByText(/en vivo cada 2 segundos/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reconectar" }));
    expect(await screen.findByText("La aplicación volvió a la red.")).toBeInTheDocument();
    expect(screen.queryByText("Aislada")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Escalar" })).toBeInTheDocument();
  });

  it("muestra los recursos de cada servicio", async () => {
    open(<AppPage />);
    expect(await screen.findByText("0.5 CPU (máximo 1) · 256 MB de memoria")).toBeInTheDocument();
  });

  it("muestra los logs", async () => {
    open(<AppPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Logs" }));
    expect(await screen.findByText(/linea dos/)).toBeInTheDocument();
  });

  it("muestra las alertas y su formulario", async () => {
    open(<AppPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Alertas" }));
    expect((await screen.findAllByText("CaidaPropia")).length).toBeGreaterThan(0);
    expect(await screen.findAllByText("Solo registrar la alerta")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: /(nueva|crear|agregar).*alerta/i }));
    const form = within(screen.getByRole("dialog"));
    const options = (name: string) => within(form.getByRole("combobox", { name })).getAllByRole("option").map(({ textContent }) => textContent);
    expect(options("Acción al activarse")).toEqual(["Seleccioná una acción", "Avisar al dueño", "Solo registrar la alerta"]);
    expect(options("Acción al resolverse")).toEqual(["Ninguna", "Avisar al dueño"]);
  });

  it("al fallar una alerta deja el formulario abierto con el error", async () => {
    open(<AppPage />, { "PATCH /alert/1/alert/1": Response.json({ detail: "Expresión rechazada" }, { status: 422 }) });
    await userEvent.click(await screen.findByRole("button", { name: "Alertas" }));
    await userEvent.click(await screen.findByRole("button", { name: "Editar la alerta CaidaPropia" }));
    const dialog = screen.getByRole("dialog", { name: "Editar alerta" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Actualizar" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Expresión rechazada");
    expect(screen.queryByText(/correctamente/)).not.toBeInTheDocument();
    stubApi({ ...api, "PATCH /alert/1/alert/1": alert });
    await userEvent.click(within(dialog).getByRole("button", { name: "Actualizar" }));
    expect(await screen.findByText(/actualizó correctamente/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("muestra los escenarios", async () => {
    open(<AppPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Escenarios" }));
    expect(await screen.findByRole("radio", { name: "Latencia de red" })).toBeInTheDocument();
  });
});

describe("menú", () => {
  it("se abre desde el botón y se cierra con Escape", async () => {
    open(<HomePage />);
    const button = await screen.findByRole("button", { name: "Abrir el menú" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Contraer el menú" })).toBeInTheDocument();
    await userEvent.keyboard("a{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(screen.getByRole("button", { name: "Expandir el menú" }));
    expect(button).toHaveAttribute("aria-expanded", "true");
  });
});

describe("laboratorio", () => {
  it("no crea una aplicación con una imagen que no existe, y dice cuál es", async () => {
    navigation.search = "appId=1";
    const calls = open(<LaboratoryPage />, {
      "GET /docker-hub/nginx/details": { exists: true }, "GET /docker-hub/mysql/details": { exists: false },
    });
    await waitFor(() => expect(document.querySelectorAll(".react-flow__node").length).toBe(5));
    await userEvent.click(screen.getByRole("button", { name: "Expandir barra lateral" }));
    await userEvent.click(screen.getByRole("button", { name: "Configuración" }));
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText(/imagen «mysql» del servicio «base» no existe/)).toBeInTheDocument();
    expect(calls.some(({ request }) => request.startsWith("PATCH"))).toBe(false);
  });

  const openNode = (id: string) => {
    const node = document.querySelector(`.react-flow__node[data-id="${id}"]`);
    expect(node, id).not.toBeNull();
    fireEvent.click(node!);
  };

  it("ofrece plantillas y proyectos propios", async () => {
    open(<LaboratoryPage />);
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("plantilla-propia")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("tab", { name: "Mis aplicaciones" }));
    await userEvent.click(within(dialog).getByText("tienda"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.querySelectorAll(".react-flow__node").length).toBe(5);
  });

  it("abre el editor de cada tipo de elemento", async () => {
    navigation.search = "appId=1";
    open(<LaboratoryPage />);
    await waitFor(() => expect(document.querySelectorAll(".react-flow__node").length).toBe(5));
    for (const [id, value] of [
      ["app-1", "tienda"], ["service-0", "web"], ["network-interna", "interna"], ["volume-0-0", "/data"],
    ]) {
      openNode(id);
      expect((await screen.findAllByDisplayValue(value)).length).toBeGreaterThan(0);
    }
    openNode("service-0");
    const memory = await screen.findByLabelText("Memoria máxima");
    expect(screen.getByLabelText("CPU máxima")).toHaveValue("1");
    fireEvent.change(memory, { target: { value: "512" } });
    expect(editorService.exportAppDto().services?.[0].resources).toEqual({ limits: { cpus: "0.5", memory: "256M" }, max: { cpus: "1", memory: "512M" } });

    await userEvent.click(screen.getByRole("button", { name: "Alertas" }));
    expect(await screen.findAllByText("Solo registrar la alerta")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Configuración" }));

    vi.spyOn(console, "error").mockImplementation(() => {});
    const copy = vi.fn(async () => {}).mockRejectedValueOnce(new Error("sin permiso"));
    vi.stubGlobal("navigator", { userAgent: "", clipboard: { writeText: copy } });
    stubApi({ ...api, "POST /apps/compose": Response.json({ detail: "Falta la imagen" }, { status: 422 }) });
    await userEvent.click(screen.getByRole("button", { name: "Ver docker-compose.yml" }));
    expect(await screen.findByText("Falta la imagen")).toBeInTheDocument();
    const calls = stubApi({ ...api, "POST /apps/compose": { content: "services:\n  web: {}" } });
    await userEvent.click(screen.getByRole("button", { name: "Ver docker-compose.yml" }));
    const file = await screen.findByRole("dialog", { name: "docker-compose.yml" });
    expect(calls[0].body).toMatchObject({ name: "tienda", services: [{ name: "web" }, { name: "base" }] });
    expect(within(file).getByText(/web: {}/)).toBeInTheDocument();
    await userEvent.click(within(file).getByRole("button", { name: "Copiar" }));
    expect(within(file).getByRole("alert")).toHaveTextContent("No se pudo copiar");
    await userEvent.click(within(file).getByRole("button", { name: "Copiar" }));
    expect(within(file).getByRole("button", { name: "Copiado" })).toBeInTheDocument();
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} });
    await userEvent.click(within(file).getByRole("button", { name: "Descargar" }));
    expect(download.mock.contexts[0]).toMatchObject({ download: "docker-compose.yml" });
    await userEvent.click(within(file).getAllByRole("button", { name: "Cerrar" })[1]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.contextMenu(document.querySelector('.react-flow__node[data-id="service-0"]')!);
  });
});
