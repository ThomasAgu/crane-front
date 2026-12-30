import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { logIn } from "@/test/utils";
import ProfileDropdown from "./ProfileComponent";

it("se usa entero con el teclado", async () => {
  logIn({ user_id: 7 });
  const logout = vi.fn(async () => {});
  render(<ProfileDropdown expanded handleLogout={logout} />);
  const trigger = screen.getByRole("button", { name: "Mi perfil" });
  await userEvent.tab();
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  await userEvent.keyboard("{Enter}");
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  await userEvent.tab();
  expect(screen.getByRole("link", { name: "Perfil" })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(logout).toHaveBeenCalledOnce();
});

it("se cierra al salir o al tocar afuera", async () => {
  render(<><ProfileDropdown expanded={false} handleLogout={vi.fn()} /><button>Otro</button></>);
  const trigger = screen.getByRole("button", { name: "Mi perfil" });
  await userEvent.click(trigger);
  expect(screen.getByRole("link", { name: "Perfil" })).toBeInTheDocument();
  await userEvent.click(document.body);
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  await userEvent.click(trigger);
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "Otro" })).toHaveFocus();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
