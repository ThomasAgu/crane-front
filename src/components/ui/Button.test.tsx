import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import Button from "./Button";

it("no envía el formulario salvo que se lo pidan", async () => {
  const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
  render(<form onSubmit={submit}><Button>Cancelar</Button><Button type="submit">Guardar</Button></form>);
  await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(submit).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
  expect(submit).toHaveBeenCalledOnce();
});

it("no se puede volver a usar mientras carga", async () => {
  const click = vi.fn();
  render(<Button loading iconOnly aria-label="Reiniciar" className="ml-auto" onClick={click}><svg /></Button>);
  const button = screen.getByRole("button", { name: "Reiniciar" });
  await userEvent.click(button);
  expect(click).not.toHaveBeenCalled();
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute("aria-busy", "true");
  expect(button).toHaveClass("ml-auto");
});
