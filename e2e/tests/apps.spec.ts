import { deployApp, expect, goTo, IMAGE, test, unique } from "./support.js";

test("crea una app en el laboratorio, la detiene y la borra", async ({ crane }) => {
  const user = await crane.createUser("Autor");
  const page = await crane.open(user);
  const name = unique("app");

  // Lo único simulado: la búsqueda depende de Docker Hub, no de CRANE.
  await page.route("**/docker-hub/search**", (route) =>
    route.fulfill({ json: [{ name: IMAGE, description: "", official: false, pulls: 0, stars: 0 }] }));

  await goTo(page, "Laboratorio");
  await page.getByRole("button", { name: "API REST simple" }).click();
  await page.getByRole("heading", { name: "Cliente Web" }).click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill(name);
  await page.getByRole("heading", { name: "API REST" }).click();
  await page.getByLabel("Nombre del servicio").fill("web");
  await page.getByLabel("Imagen").fill("whoami");
  await page.getByRole("button", { name: IMAGE }).click();
  await page.getByRole("button", { name: "Configuración" }).click();
  await page.getByRole("button", { name: "Ver docker-compose.yml" }).click();
  await expect(page.getByRole("dialog", { name: "docker-compose.yml" })).toContainText(`image: ${IMAGE}`);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Crear aplicación" }).click();
  await expect(page.getByText(/La aplicación se creó/)).toBeVisible({ timeout: 60_000 });

  await goTo(page, "Inicio");
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("Activo", { exact: true })).toBeVisible();
  // El puerto que trae la plantilla: la app responde de verdad.
  expect(await (await page.request.get("http://localhost:8080")).text()).toContain("Hostname:");

  await page.getByRole("button", { name: "Detener" }).click();
  await expect(page.getByText("La aplicación se detuvo.")).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(page.getByText("Inactivo", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Borrar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByText("La aplicación se eliminó.")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name })).toBeHidden();
  expect(await user.api.call("GET", "/apps/")).toEqual([]);
});

test("ejecuta un escenario y muestra su reporte", async ({ crane }) => {
  const user = await crane.createUser("Autor");
  const app = await deployApp(user);
  const page = await crane.open(user);

  await page.getByRole("heading", { name: app.name }).click();
  await page.getByRole("button", { name: "Escenarios" }).click();
  await page.getByRole("radio", { name: "Contenedor congelado" }).check();
  await page.getByLabel("Duración").fill("5");
  await page.getByRole("button", { name: "Ejecutar escenario" }).click();

  await expect(page.getByRole("heading", { name: "Reporte: Contenedor congelado" })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole("heading", { name: "Aprobado" })).toBeVisible();
  await expect(page.getByText("Reanudando contenedor")).toBeVisible();
});

test("mientras Docker trabaja para un usuario, los demás siguen usando CRANE", async ({ crane }) => {
  const [busy, other] = [await crane.createUser("Ocupado"), await crane.createUser("Otro")];
  // Ignora el pedido de cerrarse, así que Docker tarda 10 segundos en detenerla.
  const app = await deployApp(busy, {}, { image: "traefik:latest", command: "sleep 9999" });

  let stopped = false;
  const stopping = busy.api.call("POST", `/apps/${app.id}/stop`).then(() => { stopped = true; });
  const page = await crane.open(other);
  await goTo(page, "Repositorio");
  await expect(page.getByRole("heading", { name: "Repositorio", exact: true })).toBeVisible();
  const mine = await deployApp(other);
  expect(await other.api.call("GET", "/apps/")).toMatchObject([{ id: mine.id, status: "Running" }]);
  expect(stopped).toBe(false);
  await stopping;
});

test("escala una app y explica por qué no puede con un puerto fijo", async ({ crane }) => {
  const user = await crane.createUser("Autor");
  const scalable = await deployApp(user, {}, {}, { max_scale: 2 });
  const fixed = await deployApp(user, {}, { ports: ["8082:80"] }, { max_scale: 2 });
  const page = await crane.open(user);
  const scale = () => page.getByRole("button", { name: "Escalar" });
  await expect(scale()).toHaveCount(2);

  // Las tarjetas salen en el orden en que se crearon.
  await scale().first().click();
  await expect(page.getByText("La aplicación se escaló.")).toBeVisible({ timeout: 30_000 });
  await scale().last().click();
  await expect(page.getByText(/usa el puerto fijo 8082/)).toBeVisible();
  expect(await user.api.call("GET", "/apps/")).toMatchObject([
    { id: scalable.id, current_scale: 2 }, { id: fixed.id, current_scale: 1, status: "Running" },
  ]);
  // Detenerla e iniciarla no pierde las réplicas.
  await user.api.call("POST", `/apps/${scalable.id}/stop`);
  await user.api.call("POST", `/apps/${scalable.id}/start`);
});
