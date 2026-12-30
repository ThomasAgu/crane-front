import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionsContext } from "@/context/PermissionContext";
import type { GroupDto } from "@/lib/dto/GroupDto";
import { logIn, stubApi } from "@/test/utils";
import GroupDetail from "./GroupDetail";
import GroupForm from "./GroupForm";
import GroupGrid from "./GroupGrid";

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn() }) }));

const member = { id: 8, full_name: "Beto", email: "beto@example.com" };
const group = {
  id: 1, name: "Redes", description: "", created_by: 7, created_at: "2026-01-01", updated_at: "",
  user_groups: [{ user: member }],
  tasks: [
    { id: 1, publish_date: "2020-01-01", deliver_date: "2020-02-01", task: { name: "Publicada" } },
    { id: 2, publish_date: "2100-01-01", deliver_date: "2100-02-01", task: { name: "Programada" } },
  ],
};

const withRole = (name: string, children: React.ReactNode) => (
  <PermissionsContext.Provider
    value={{
      permissions: [], roles: [{ id: 1, name, built_in: true }], hasPermission: () => true,
      loading: false, refreshPermissions: async () => {},
    }}
  >
    {children}
  </PermissionsContext.Provider>
);

describe("detalle del grupo", () => {
  const open = async (userId: number, role = "PROFESSOR") => {
    logIn({ user_id: userId });
    stubApi({ "GET /groups/1": group, "GET /tasks": [], "GET /users": [] });
    render(withRole(role, <GroupDetail groupId="1" />));
    await screen.findByRole("heading", { name: "Redes" });
  };

  it.each([["quien lo creó", 7, "PROFESSOR"], ["un ADMIN", 9, "ADMIN"]])("permite administrarlo a %s", async (_name, userId, role) => {
    await open(userId, role);
    expect(screen.getByRole("button", { name: "Agregar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eliminar a Beto del grupo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Asignar tarea" })).toBeInTheDocument();
    expect(screen.getAllByTitle("Desasignar tarea")).toHaveLength(2);
    expect(screen.getByText("Programada")).toBeInTheDocument();
  });

  it("asigna una tarea con sus fechas", async () => {
    logIn({ user_id: 7 });
    const calls = stubApi({
      "GET /groups/1": group, "GET /tasks": [{ id: 3, name: "tp-inicial" }], "GET /users": [], "POST /tasks/assign": {},
    });
    render(withRole("PROFESSOR", <GroupDetail groupId="1" />));
    await userEvent.click(await screen.findByRole("button", { name: "Asignar tarea" }));
    const assign = screen.getByRole("button", { name: "Asignar" });
    expect(assign).toBeDisabled();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Tarea" }), "tp-inicial");
    fireEvent.change(screen.getByLabelText(/Publicación/), { target: { value: "2100-01-02" } });
    fireEvent.change(screen.getByLabelText(/Entrega/), { target: { value: "2100-01-01" } });
    fireEvent.submit(document.querySelector("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("no puede ser superior a la fecha de entrega");
    fireEvent.change(screen.getByLabelText(/Entrega/), { target: { value: "2100-01-09" } });
    await userEvent.click(assign);
    await waitFor(() => expect(calls.find(({ request }) => request === "POST /tasks/assign")?.body).toMatchObject({ task_id: 3, group_id: 1 }));
    expect(await screen.findByText("Se agregó la tarea al grupo")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Asignar" })).not.toBeInTheDocument();
  });

  it("solo deja consultarlo a los demás integrantes, aunque sean profesores", async () => {
    await open(8);
    expect(screen.getByText("Beto")).toBeInTheDocument();
    expect(screen.getByText("Publicada")).toBeInTheDocument();
    expect(screen.queryByText("Programada")).not.toBeInTheDocument();
    for (const name of ["Agregar", "Eliminar a Beto del grupo", "Asignar tarea"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByTitle("Desasignar tarea")).not.toBeInTheDocument();
  });
});

describe("lista de grupos", () => {
  beforeEach(() => { logIn({ user_id: 7 }); });

  it("solo ofrece borrar los propios", async () => {
    const onDelete = vi.fn();
    const groups = [group, { ...group, id: 2, name: "Ajeno", created_by: 9 }] as unknown as GroupDto[];
    render(<GroupGrid groups={groups} canCreate onDelete={onDelete} />);
    expect(screen.queryByRole("button", { name: "Eliminar grupo Ajeno" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Eliminar grupo Redes" }));
    expect(onDelete).toHaveBeenCalledWith(1);
  });

  it("ofrece borrar todos a un ADMIN", () => {
    const groups = [{ ...group, created_by: 9 }] as unknown as GroupDto[];
    render(withRole("ADMIN", <GroupGrid groups={groups} canCreate onDelete={vi.fn()} />));
    expect(screen.getByRole("button", { name: "Eliminar grupo Redes" })).toBeInTheDocument();
  });

  it("explica cuando no hay ninguno, según lo que cada uno puede hacer", () => {
    const { rerender } = render(<GroupGrid groups={[]} canCreate onDelete={vi.fn()} />);
    expect(screen.getByText("Aún no hay grupos")).toBeInTheDocument();
    expect(screen.getByText(/^Creá un grupo/)).toBeInTheDocument();
    rerender(<GroupGrid groups={[]} canCreate={false} onDelete={vi.fn()} />);
    expect(screen.queryByText(/^Creá un grupo/)).not.toBeInTheDocument();
  });
});

describe("GroupForm", () => {
  it("cierra las sugerencias al elegir a alguien y al terminar un clic afuera", async () => {
    logIn();
    stubApi({ "GET /users": [member, { id: 9, full_name: "Caro", email: "caro@example.com" }] });
    render(<GroupForm onSubmit={vi.fn()} onCancel={vi.fn()} />);
    const search = screen.getByLabelText("Agregar usuarios");
    await userEvent.type(search, "beto");
    await userEvent.click(await screen.findByRole("button", { name: /beto@example.com/ }));
    expect(screen.getByRole("button", { name: "Quitar a Beto" })).toBeInTheDocument();
    expect(search).toHaveFocus();
    expect(screen.queryByText("caro@example.com")).not.toBeInTheDocument();

    await userEvent.type(search, "c");
    expect(screen.getByText("caro@example.com")).toBeInTheDocument();
    // Si se cerrara al apretar, el formulario se movería y el botón perdería el clic.
    fireEvent.mouseDown(screen.getByRole("button", { name: "Crear grupo" }));
    expect(screen.getByText("caro@example.com")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Crear grupo" }));
    await waitFor(() => expect(screen.queryByText("caro@example.com")).not.toBeInTheDocument());
  });
});
