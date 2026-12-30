import { deployApp, expect, test, unique } from "./support.js";

// Prometheus, Alertmanager y sus esperas suman cerca de un minuto.
test("una alerta propia vuelve a iniciar la app detenida", { tag: "@slow" }, async ({ crane }) => {
  test.setTimeout(240_000);
  const user = await crane.createUser("Autor");
  const app = await deployApp(user);
  const alert = unique("caida");
  const page = await crane.open(user);

  await page.getByRole("heading", { name: app.name }).click();
  await page.getByRole("button", { name: "Alertas" }).click();
  await page.getByRole("button", { name: "Crear alerta" }).click();
  const form = page.getByRole("dialog", { name: "Crear nueva alerta" });
  await form.getByLabel("Nombre de la alerta").fill(alert);
  await form.getByLabel("Expresión Prometheus (PromQL)").fill(`up{job="${app.name}-${app.id}"} == 0`);
  await form.getByLabel("Duración").selectOption("5s");
  await form.getByLabel("Resumen").fill("La app no responde");
  // Sin esto también la levantaría la regla global, y el test no probaría la alerta propia.
  await form.getByLabel("Reemplazar alerta global").selectOption("service_down");
  await form.getByLabel("Acción al activarse").selectOption("start_app");
  await form.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(page.getByRole("heading", { name: alert })).toBeVisible();

  await page.getByRole("button", { name: "Detener" }).click();
  await expect(page.getByText("La aplicación se detuvo.")).toBeVisible({ timeout: 30_000 });
  const status = async () => (await user.api.call<Array<{ status: string }>>("GET", "/apps/"))[0].status;
  expect(await status()).toBe("Stopped");

  await expect.poll(status, { timeout: 120_000, intervals: [2_000] }).toBe("Running");
  await page.goto("/home");
  await expect(page.getByText("Activo", { exact: true })).toBeVisible();
  await page.getByRole("heading", { name: app.name }).click();
  await page.getByRole("button", { name: "Estadísticas" }).click();
  await expect(page.getByRole("article").filter({ hasText: alert })).toBeVisible({ timeout: 30_000 });
});

test("una app detenida sin alertas propias sigue detenida", { tag: "@slow" }, async ({ crane }) => {
  test.setTimeout(180_000);
  const user = await crane.createUser("Autor");
  const app = await deployApp(user);
  const page = await crane.open(user);

  await page.getByRole("heading", { name: app.name }).click();
  await page.getByRole("button", { name: "Detener" }).click();
  await expect(page.getByText("La aplicación se detuvo.")).toBeVisible({ timeout: 30_000 });

  // La regla global avisa igual; lo que no tiene que hacer es iniciarla.
  const alerts = async () => {
    const report = await user.api.call<{ alerts: Array<{ alert_name: string }> }>("GET", `/reports/${app.id}/alerts?time_range=1h`);
    return report.alerts.map((alert) => alert.alert_name);
  };
  await expect.poll(alerts, { timeout: 120_000, intervals: [2_000] }).toContain("service_down");
  await page.goto("/home");
  await expect(page.getByText("Inactivo", { exact: true })).toBeVisible();
});

test("una alerta avisa a su dueño en la campanita y a nadie más", { tag: "@slow" }, async ({ crane }) => {
  test.setTimeout(180_000);
  const [user, other] = [await crane.createUser("Autor"), await crane.createUser("Otro")];
  const app = await deployApp(user);
  const alert = unique("aviso");
  const page = await crane.open(user);

  await page.getByRole("heading", { name: app.name }).click();
  await page.getByRole("button", { name: "Alertas" }).click();
  await page.getByRole("button", { name: "Crear alerta" }).click();
  const form = page.getByRole("dialog", { name: "Crear nueva alerta" });
  await form.getByLabel("Nombre de la alerta").fill(alert);
  await form.getByLabel("Expresión Prometheus (PromQL)").fill(`up{job="${app.name}-${app.id}"} == 1`);
  await form.getByLabel("Duración").selectOption("5s");
  await form.getByLabel("Resumen").fill("La app está en marcha");
  await form.getByLabel("Acción al activarse").selectOption("Avisar al dueño de la aplicación");
  await form.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(page.getByRole("article").filter({ hasText: alert })).toContainText("Avisar al dueño de la aplicación");

  const notices = async ({ api }: typeof user) => (await api.call<Array<{ name: string }>>("GET", "/notifications/")).map(({ name }) => name);
  await expect.poll(() => notices(user), { timeout: 120_000, intervals: [2_000] }).toContain(`Alerta en '${app.name}': ${alert}`);
  expect(await notices(other)).toEqual([]);
  await page.reload();
  await page.getByRole("button", { name: /^Notificaciones/ }).click();
  await expect(page.getByRole("dialog", { name: "Notificaciones" })).toContainText("La app está en marcha");
});
