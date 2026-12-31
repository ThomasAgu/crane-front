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

test("las redes separan a los servicios, y las variables de la app les llegan", async ({ crane }) => {
  const user = await crane.createUser("Autor");
  // Traefik responde OK en /ping y deja probar las conexiones desde sus logs.
  const image = "traefik:latest";
  const check = "sh -c 'sleep 3; for host in api db; do wget -T3 -qO- http://$host:8080/ping > /dev/null 2>&1 && echo ve-$host || echo no-ve-$host; done; echo modo-$MODO; sleep 999'";
  const server = "--ping=true --entrypoints.traefik.address=:8080";
  const app = await user.api.call<{ id: number }>("POST", "/apps/", {
    name: unique("redes"), environment: { MODO: "general" }, services: [
      { name: "web", image, command: check, networks: [{ name: "publica" }] },
      { name: "api", image, command: server, networks: [{ name: "publica" }, { name: "datos" }] },
      { name: "db", image, command: server, networks: [{ name: "datos" }] },
    ],
  });
  await expect.poll(() => user.api.call<string>("POST", `/apps/${app.id}/logs`), { timeout: 20_000 }).toContain("modo-general");
  const logs = await user.api.call<string>("POST", `/apps/${app.id}/logs`);
  expect(logs).toContain("ve-api");
  expect(logs).not.toContain("no-ve-api");
  expect(logs).toContain("no-ve-db");
});

test("los errores de Docker dicen qué corregir", async ({ crane }) => {
  test.setTimeout(150_000);
  const user = await crane.createUser("Autor");
  const create = (service: object) => user.api.call("POST", "/apps/", { name: unique("error"), services: [{ name: "web", ...service }] });
  await expect(create({ image: "traefik/no-existe-esta-imagen" })).rejects.toThrow("no existe en Docker Hub o es privada");
  await expect(create({ image: "traefik:latest", command: "sh -c 'echo falta-la-clave; exit 1'" })).rejects.toThrow("falta-la-clave");
  await deployApp(user, {}, { ports: ["8086:80"] });
  await expect(create({ image: IMAGE, ports: ["8086:80"] })).rejects.toThrow("El puerto 8086 de la computadora ya está en uso");
});
