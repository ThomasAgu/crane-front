import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import DeleteModal from "./DeleteModal";
import Modal from "./Modal";

it("enfoca el primer campo y se cierra con Escape, la cruz o el gesto del sistema", async () => {
  const close = vi.fn();
  render(<Modal title="Crear" description="Completá los datos" onClose={close}><input aria-label="Nombre" /></Modal>);
  const dialog = screen.getByRole("dialog", { name: "Crear" });
  expect(dialog).toHaveAccessibleDescription("Completá los datos");
  expect(screen.getByLabelText("Nombre")).toHaveFocus();
  await userEvent.keyboard("a{Escape}");
  await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(close).toHaveBeenCalledTimes(3);
  fireEvent.mouseDown(dialog);
  expect(close).toHaveBeenCalledTimes(3);
});

it("no se cierra mientras guarda ni si un campo ya usó Escape", async () => {
  const close = vi.fn();
  const field = <input aria-label="Buscar" onKeyDown={(event) => event.preventDefault()} />;
  const { rerender } = render(<Modal title="Crear" onClose={close}>{field}</Modal>);
  await userEvent.keyboard("{Escape}");
  rerender(<Modal title="Crear" onClose={close} busy closeOnBackdrop><p>Guardando</p></Modal>);
  expect(screen.getByRole("button", { name: "Cerrar" })).toBeDisabled();
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  fireEvent.mouseDown(screen.getByRole("dialog"));
  expect(close).not.toHaveBeenCalled();
});

it("puede no tener forma de cerrarse", () => {
  render(<Modal title="Creando" hideHeader />);
  fireEvent.keyDown(screen.getByRole("dialog", { name: "Creando" }), { key: "Escape" });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

it("confirma antes de eliminar sin activar lo que hay detrás", async () => {
  const [remove, setActive, behind] = [vi.fn(), vi.fn(), vi.fn()];
  render(
    <div onClick={behind}>
      <DeleteModal itemName="tienda" itemType="aplicación" deleteFunction={remove} setActive={setActive} />
    </div>
  );
  expect(screen.getByRole("dialog")).toHaveAccessibleDescription(/tienda \(aplicación\)/);
  expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(remove).toHaveBeenCalledOnce();
  expect(setActive).toHaveBeenCalledWith(false);
  expect(behind).not.toHaveBeenCalled();
});
