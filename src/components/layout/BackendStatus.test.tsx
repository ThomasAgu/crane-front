import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { createQueryWrapper, stubApi } from "@/test/utils";
import BackendStatus from "./BackendStatus";

const show = () => render(<BackendStatus />, { wrapper: createQueryWrapper() });
const down = { "GET /health": new TypeError("Failed to fetch") };

it("no muestra nada si el backend responde, aunque no haya sesión", async () => {
  const calls = stubApi({ "GET /health": { status: "ok" } });
  show();
  await waitFor(() => expect(calls).toHaveLength(1));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("explica cómo iniciar el backend cuando no responde", async () => {
  stubApi(down);
  show();
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("No hay conexión con el backend de CRANE.");
  expect(alert).toHaveTextContent("docker compose up -d --build");
  expect(alert).toHaveTextContent("http://api.test/api/v1");
});

it("también avisa si el backend responde con un error", async () => {
  stubApi({ "GET /health": new Response(null, { status: 503 }) });
  show();
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});

it("se oculta al reintentar cuando el backend vuelve", async () => {
  stubApi(down);
  show();
  await screen.findByRole("alert");
  stubApi({ "GET /health": { status: "ok" } });
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});
