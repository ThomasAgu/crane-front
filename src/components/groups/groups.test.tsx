import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionsContext } from "@/context/PermissionContext";
import type { GroupDto } from "@/lib/dto/GroupDto";
import { logIn, stubApi } from "@/test/utils";
import GroupDetail from "./GroupDetail";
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

describe("detalle del grupo", () => {
  const open = async (userId: number) => {
    logIn({ user_id: userId });
    stubApi({ "GET /groups/1": group, "GET /tasks": [], "GET /users": [] });
    render(
      <PermissionsContext.Provider
        value={{
          permissions: [], roles: [], hasPermission: () => true, loading: false,
          refreshPermissions: async () => {},
        }}
      >
        <GroupDetail groupId="1" />
      </PermissionsContext.Provider>,
    );
    await screen.findByRole("heading", { name: "Redes" });
  };

  it("permite administrarlo a quien lo creó", async () => {
    await open(7);
    expect(screen.getByRole("button", { name: "Agregar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eliminar a Beto del grupo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Asignar tarea" })).toBeInTheDocument();
    expect(screen.getAllByTitle("Desasignar tarea")).toHaveLength(2);
    expect(screen.getByText("Programada")).toBeInTheDocument();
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
    render(<GroupGrid groups={groups} onDelete={onDelete} />);
    expect(screen.queryByRole("button", { name: "Eliminar grupo Ajeno" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Eliminar grupo Redes" }));
    expect(onDelete).toHaveBeenCalledWith(1);
  });

  it("explica cuando no hay ninguno", () => {
    render(<GroupGrid groups={[]} onDelete={vi.fn()} />);
    expect(screen.getByText("Aún no hay grupos")).toBeInTheDocument();
  });
});
