import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import Menu from "./Menu";
import Tabs from "./Tabs";

it("el menú se recorre con flechas y se cierra solo", async () => {
  const remove = vi.fn();
  render(<><Menu label="Más acciones" items={[{ label: "Abrir", onSelect: vi.fn() }, { label: "Borrar", danger: true, onSelect: remove }]}>+</Menu><button>Otro</button></>);
  const trigger = screen.getByRole("button", { name: "Más acciones" });
  await userEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("menuitem", { name: "Abrir" })).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  expect(screen.getByRole("menuitem", { name: "Borrar" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  for (const leave of [
    () => userEvent.click(screen.getByRole("button", { name: "Otro" })),
    () => userEvent.keyboard("{Tab}"),
    async () => { fireEvent.scroll(document); },
    () => userEvent.click(trigger),
  ]) {
    await userEvent.click(trigger);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    await leave();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  }
  await userEvent.click(trigger);
  await userEvent.click(screen.getByRole("menuitem", { name: "Borrar" }));
  expect(remove).toHaveBeenCalledOnce();
});

it("las pestañas se recorren con flechas", async () => {
  const Example = () => {
    const [value, setValue] = useState<"a" | "b">("a");
    return <Tabs label="Ejemplo" value={value} onChange={setValue} tabs={[{ id: "a", label: "Uno", count: 3 }, { id: "b", label: "Dos" }]}>Contenido {value}</Tabs>;
  };
  render(<Example />);
  await userEvent.tab();
  expect(screen.getByRole("tab", { name: "Uno 3" })).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  expect(screen.getByRole("tab", { name: "Dos" })).toHaveFocus();
  expect(screen.getByRole("tabpanel", { name: "Dos" })).toHaveTextContent("Contenido b");
  await userEvent.keyboard("{ArrowRight}{Home}");
  expect(screen.getByRole("tab", { name: "Uno 3" })).toHaveAttribute("aria-selected", "true");
});
