import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import type { UserDataDto } from "@/lib/dto/UserDto";
import { logIn, stubApi } from "@/test/utils";
import { UserRow } from "./UserRow";

const roles = [{ id: 1, name: "ADMIN" }, { id: 2, name: "PROFESSOR" }] as UserDataDto["roles"];
const user = { id: 7, full_name: "Ana", email: "ana@x.com", is_active: true, roles } as UserDataDto;
const showAlert = vi.fn();

function show(data = user) {
  render(<table><tbody><UserRow user={data} roles={roles} onUserUpdated={vi.fn()} onShowAlert={showAlert} /></tbody></table>);
}

beforeEach(() => {
  logIn();
  showAlert.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("quita un rol y avisa si no se pudo", async () => {
  stubApi({ "DELETE /roles/2/user/7": {} });
  show();
  const remove = screen.getByRole("button", { name: "Quitar el rol PROFESSOR" });
  await userEvent.click(remove);
  await waitFor(() => expect(showAlert).toHaveBeenLastCalledWith('Se eliminó el rol "PROFESSOR" del usuario.', "info", "Rol quitado"));
  stubApi({});
  await userEvent.click(remove);
  await waitFor(() => expect(showAlert).toHaveBeenLastCalledWith("No se pudo eliminar el rol del usuario.", "error", "Error"));
});

it.each([
  [true, "disable", "Activa", "El usuario quedó deshabilitado."],
  [false, "enable", "Inactiva", "El usuario quedó habilitado."],
])("cambia el estado de la cuenta (activa: %s)", async (is_active, action, label, message) => {
  const calls = stubApi({ [`POST /users/${action}/7`]: {}, [`POST /users/7/${action}`]: {} });
  show({ ...user, is_active });
  expect(screen.getByText(label)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("switch", { name: "Cuenta de Ana activa" }));
  await waitFor(() => expect(showAlert).toHaveBeenCalledWith(message, expect.any(String), expect.any(String)));
  expect(calls).toHaveLength(1);
});

it("agrega un rol desde el menú, con el teclado", async () => {
  const calls = stubApi({ "POST /roles/2/user/7": {} });
  show({ ...user, roles: [roles[0]] });
  expect(screen.queryByRole("button", { name: /Quitar el rol/ })).not.toBeInTheDocument();
  const trigger = screen.getByRole("button", { name: "Agregar un rol a Ana" });
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("menuitem", { name: "PROFESSOR" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await waitFor(() => expect(showAlert).toHaveBeenCalledWith('Se asignó el rol "PROFESSOR" al usuario.', "success", "Rol asignado"));
  expect(calls).toHaveLength(1);
  expect(trigger).toHaveFocus();
});
