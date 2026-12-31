import { networkInterfaces } from "node:os";
import { deployApp, expect, IMAGE, test, unique } from "./support.js";

interface Traefik { url: string; ports: Record<string, unknown> }

/** La dirección con la que otra computadora de la red llegaría a esta. */
const networkAddress = () => Object.entries(networkInterfaces())
  .filter(([name]) => /^e(th|n)/.test(name))
  .flatMap(([, addresses]) => addresses ?? [])
  .find(({ family }) => family === "IPv4")!.address;

test("una app solo acepta conexiones de esta computadora y su Traefik no tiene panel", async ({ crane, request }) => {
  const user = await crane.createUser("Autor");
  const app = await deployApp(user, {}, { ports: ["0.0.0.0:8081:80"], volumes: [{ path: "/datos" }] });
  const { traefik } = await user.api.call<{ traefik: Traefik }>("GET", `/apps/${app.id}`);

  expect(Object.keys(traefik.ports)).toEqual(["80/tcp"]);
  expect(await (await request.get("http://localhost:8081")).text()).toContain("Hostname:");
  expect((await request.get(`${traefik.url}dashboard/`)).status()).toBe(404);
  for (const port of ["8081", new URL(traefik.url).port]) {
    await expect(request.get(`http://${networkAddress()}:${port}`), port).rejects.toThrow("ECONNREFUSED");
  }

  // Sin el panel, Prometheus tiene que seguir leyendo las métricas de Traefik.
  const query = encodeURIComponent(`up{job="${app.name}-${app.id}"}`);
  await expect.poll(async () => {
    const { data } = await (await request.get(`http://localhost:9090/api/v1/query?query=${query}`)).json();
    return data.result[0]?.value[1];
  }, { timeout: 40_000 }).toBe("1");
});

test("una app no puede leer los secretos de CRANE ni las carpetas de la computadora", async ({ crane, request }) => {
  const user = await crane.createUser("Curioso");
  // whoami muestra esta variable en su respuesta.
  await deployApp(user, { WHOAMI_NAME: "${ADMIN_PASSWORD}" }, { ports: ["8081:80"] });
  expect(await (await request.get("http://localhost:8081")).text()).toContain("Name: ${ADMIN_PASSWORD}");

  for (const path of ["/etc:/datos", "../../../../..:/datos", "/var/run/docker.sock:/var/run/docker.sock"]) {
    const app = { name: unique("app"), services: [{ name: "web", image: IMAGE, volumes: [{ path }] }] };
    expect(await user.api.status("POST", "/apps/", app), path).toBe(422);
  }
  expect(await user.api.call("GET", "/apps/")).toHaveLength(1);
});

test("nadie llega a OPA ni a Alertmanager, que no piden contraseña", async ({ crane, request }) => {
  // Con Docker Desktop, las apps llegan a todo lo que se publica en localhost.
  for (const port of [8181, 9093]) {
    await expect(request.get(`http://localhost:${port}`), String(port)).rejects.toThrow("ECONNREFUSED");
  }

  // La API sí llega: responde según los permisos de cada uno.
  const user = await crane.createUser("Alumno");
  expect(await user.api.status("GET", "/apps/")).toBe(200);
  expect(await user.api.status("GET", "/users/")).toBe(403);
});
