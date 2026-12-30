import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import NotificationBell from "./NotificationBell";

/** Como las manda la API: en UTC y sin zona. */
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString().slice(0, 19);

vi.mock("@/context/NotificationContext", () => ({
  useNotifications: () => ({
    unreadCount: 3,
    notifications: [
      { id: "1", name: "Vieja", read_by_user: true, created_at: "2020-05-10T12:00:00" },
      { id: "2", name: "De hace horas", read_by_user: false, created_at: ago(185) },
      { id: "3", name: "Reciente", read_by_user: false, created_at: ago(5) },
      { id: "4", name: "Recién llegada", read_by_user: false, created_at: ago(0) },
      { id: "5", name: "Sin fecha", read_by_user: true, created_at: "" },
    ],
  }),
}));

it("dice cuánto hace que llegó cada una, con las nuevas primero", async () => {
  render(<NotificationBell expanded />);
  await userEvent.click(screen.getByRole("button", { name: "Notificaciones, 3 sin leer" }));
  const rows = screen.getAllByRole("article").map((row) => row.textContent);
  expect(rows[0]).toMatch(/Recién llegadaAhora/);
  expect(rows[1]).toMatch(/RecienteHace 5 min/);
  expect(rows[2]).toMatch(/De hace horasHace 3 h/);
  expect(screen.getByText("10 may 2020")).toBeInTheDocument();
  expect(screen.getByText("Fecha no disponible")).toBeInTheDocument();
});
