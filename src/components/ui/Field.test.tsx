import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import UserInviteInput from "@/components/groups/UserInviteInput";
import type { UserDataDto } from "@/lib/dto/UserDto";
import { requiredValidator } from "@/lib/validators/RequiredValidator";
import { logIn, stubApi } from "@/test/utils";
import Field from "./Field";
import InputText from "./InputText";

it("vincula la etiqueta, la ayuda y el error con el campo", () => {
  const field = (error?: string) => (
    <Field label="Nombre" hint="Hasta 20 letras" error={error} required>{(control) => <input {...control} />}</Field>
  );
  const { rerender } = render(field());
  const input = screen.getByRole("textbox", { name: "Nombre" });
  expect(input).toBeRequired();
  expect(input).toBeValid();
  expect(input).toHaveAccessibleDescription("Hasta 20 letras");
  rerender(field("Ya existe"));
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription("Ya existe");
  expect(screen.queryByText("Hasta 20 letras")).not.toBeInTheDocument();
});

it("InputText muestra el error propio o el que recibe", async () => {
  const Form = ({ error }: { error?: string }) => {
    const [value, setValue] = useState("a");
    return <InputText label="Nombre" type="text" value={value} setValue={setValue} liveValidators={[requiredValidator]} error={error} />;
  };
  const { rerender } = render(<Form error="Ya existe" />);
  expect(screen.getByRole("alert")).toHaveTextContent("Ya existe");
  rerender(<Form />);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await userEvent.clear(screen.getByRole("textbox", { name: "Nombre" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Este campo es obligatorio");
});

it("al borrar la búsqueda vuelve a ofrecer todos los usuarios", async () => {
  logIn();
  const people = [{ id: 1, full_name: "Ana", email: "ana@x.com" }, { id: 2, full_name: "Beto", email: "beto@x.com" }];
  stubApi({ "GET /users": people });
  const add = vi.fn();
  const Form = () => {
    const [users, setUsers] = useState<UserDataDto[]>([]);
    return (
      <UserInviteInput
        label="Usuarios" selectedUsers={users} onRemoveUser={(id) => setUsers(users.filter((user) => user.id !== id))}
        onAddUser={(user) => { add(user.id); setUsers([...users, user]); }}
      />
    );
  };
  render(<Form />);
  const input = await screen.findByRole("textbox", { name: "Usuarios" });
  await userEvent.type(input, "bet");
  expect(screen.queryByRole("button", { name: /Ana/ })).not.toBeInTheDocument();
  await userEvent.clear(input);
  await userEvent.click(await screen.findByRole("button", { name: /Ana/ }));
  expect(add).toHaveBeenCalledWith(1);
  expect(screen.getByRole("button", { name: "Quitar a Ana" })).toBeInTheDocument();
  await userEvent.type(input, "zzz");
  expect(screen.getByText("No se encontraron usuarios")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByText("No se encontraron usuarios")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Quitar a Ana" }));
  expect(screen.queryByRole("button", { name: "Quitar a Ana" })).not.toBeInTheDocument();
});

it("si no puede cargar los usuarios, lo dice", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(<UserInviteInput label="Usuarios" selectedUsers={[]} onAddUser={vi.fn()} onRemoveUser={vi.fn()} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pudieron cargar los usuarios");
});
