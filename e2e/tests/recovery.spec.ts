import { deployApp, expect, IMAGE, test, unique } from "./support.js";

const alert = (name: string, expr: string, action: string) => ({
  alert: name, expr, for_time: "5s", severity: "warning", summary: "Prueba", description: "", firing_action: action,
});

test("las alertas aíslan, dan más recursos y vuelven a la versión anterior", { tag: "@slow" }, async ({ crane, request }) => {
  test.setTimeout(240_000);
  const user = await crane.createUser("Autor");
  const create = (id: number, body: object) => user.api.call("POST", `/alert/${id}`, body);
  const resources = { limits: { cpus: "0.5", memory: "128M" }, max: { cpus: "1", memory: "160M" } };
  const isolated = await deployApp(user, {}, { ports: ["8083:80"] });
  const small = await deployApp(user, {}, { ports: ["8084:80"], resources });
  const broken = await deployApp(user);

  expect((await request.get("http://localhost:8083")).ok()).toBe(true);
  // La versión nueva arranca bien y se cae a los pocos segundos.
  await user.api.call("PATCH", `/apps/${broken.id}`, {
    name: broken.name, services: [{ name: "web", image: "traefik:latest", command: "sleep 5", restart_policy: "no" }],
  });
  await create(broken.id, alert(unique("caida"), `container_up{container_label_crane_app_id="${broken.id}"} == 0`, "rollback_app"));
  await create(isolated.id, alert(unique("raro"), `up{job="${isolated.name}-${isolated.id}"} == 1`, "isolate_app"));
  await create(small.id, alert(unique("lenta"), `up{job="${small.name}-${small.id}"} == 1`, "increase_resources"));

  const notices = async () => (await user.api.call<Array<{ name: string; description: string }>>("GET", "/notifications/"))
    .filter(({ name }) => name.startsWith("CRANE actuó")).map(({ name }) => name).sort();
  await expect.poll(notices, { timeout: 150_000, intervals: [2_000] })
    .toEqual([isolated, small, broken].map(({ name }) => `CRANE actuó sobre '${name}'`).sort());

  const apps = await user.api.call<Array<{ id: number; status: string; services: Array<{ image: string; resources: object }> }>>("GET", "/apps/");
  const find = (id: number) => apps.find((app) => app.id === id)!;
  expect(find(broken.id)).toMatchObject({ status: "Running", services: [{ image: IMAGE }] });
  expect(find(small.id).services[0].resources).toMatchObject({ limits: { cpus: "0.75", memory: "160M" } });
  expect((await request.get("http://localhost:8084")).ok()).toBe(true);
  expect(find(isolated.id).status).toBe("Isolated");
  await expect(request.get("http://localhost:8083", { timeout: 3_000 })).rejects.toThrow();

  const page = await crane.open(user);
  await expect(page.getByText("Aislada", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reconectar" }).click();
  await expect(page.getByText("La aplicación volvió a la red.")).toBeVisible({ timeout: 40_000 });
  await expect.poll(async () => (await request.get("http://localhost:8083")).ok()).toBe(true);
});
