import { expect, it } from "vitest";
import { actionLabel } from "./alertActions";

it("muestra el nombre de la acción, o el interno si la API no la conoce", () => {
  const actions = [{ id: 1, name: "start_app", description: "Iniciar la aplicación" }];
  expect(actionLabel(actions, "start_app")).toBe("Iniciar la aplicación");
  expect(actionLabel(actions, "otra")).toBe("otra");
  expect(actionLabel(actions, "")).toBe("Ninguna");
});
