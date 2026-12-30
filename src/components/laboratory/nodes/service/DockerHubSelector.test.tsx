import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import DockerImageSelector from "./DockerHubSelector";

vi.mock("@/lib/editor/DockerHubService", () => ({
  searchDockerImages: async () => [{ name: "nginx", description: "Servidor web", official: true }, { name: "bitnami/nginx" }],
}));

it("busca una imagen y la elige con el teclado", async () => {
  const pick = vi.fn();
  const Form = () => {
    const [value, setValue] = useState("");
    return <DockerImageSelector value={value} onChange={setValue} onPickImage={(name) => { pick(name); setValue(name); }} />;
  };
  render(<Form />);
  const input = screen.getByRole("textbox", { name: "Imagen" });
  expect(input).toHaveAccessibleDescription("La imagen del contenedor es obligatoria.");
  await userEvent.type(input, "ngi");
  const option = await screen.findByRole("button", { name: /^nginx/ });
  expect(option).toHaveTextContent("Oficial");
  await userEvent.tab();
  expect(option).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(pick).toHaveBeenCalledWith("nginx");
  expect(input).toHaveValue("nginx");
  expect(input).toBeValid();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
