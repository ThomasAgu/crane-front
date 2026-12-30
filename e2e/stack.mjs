/**
 * Levanta un CRANE descartable para los tests E2E, dentro de un contenedor con su propio Docker.
 * En el Docker de la computadora solo existen el contenedor y el volumen que se nombran acá.
 */
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CONTAINER = "crane-e2e";
const CACHE = "crane-e2e-docker";
const LABEL = "crane.e2e=true";
const DOCKER_IMAGE = "docker:28.5.2-dind";
const APP_IMAGES = ["traefik:latest", "traefik/whoami:latest"];

const E2E = dirname(fileURLToPath(import.meta.url));
const FRONT = dirname(E2E);
const BACK = resolve(process.env.CRANE_BACK_DIR ?? join(FRONT, "../../crane-rest-api"));
const RESULTS = join(E2E, "results");
const version = JSON.parse(readFileSync(join(E2E, "package.json"), "utf8")).devDependencies["@playwright/test"];
const PLAYWRIGHT_IMAGE = `mcr.microsoft.com/playwright:v${version}-noble`;

const ADMIN = { E2E_ADMIN_EMAIL: "admin@e2e.test", E2E_ADMIN_PASSWORD: "e2e-admin-password" };

function run(args, { quiet = false, allowFailure = false } = {}) {
  const result = spawnSync("docker", args, { stdio: quiet ? "pipe" : "inherit", encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    throw new Error(`Falló: docker ${args.join(" ")}\n${result.stderr ?? ""}`);
  }
  return { ok: result.status === 0, output: (result.stdout ?? "").trim() };
}

/** Ejecuta un comando dentro del entorno de los tests, nunca en el Docker de la computadora. */
const inside = (args, options) => run(["exec", ...args], options);
const sh = (script, options) => inside([CONTAINER, "sh", "-c", script], options);

function step(message) {
  console.log(`\n> ${message}`);
}

/** El contenedor de los tests, o null. Se niega a tocar uno con el mismo nombre que no sea suyo. */
function findContainer() {
  const { ok, output } = run(["container", "inspect", "--format", "{{json .Config.Labels}} {{.State.Running}}", CONTAINER], { quiet: true, allowFailure: true });
  if (!ok) return null;
  if (!output.includes('"crane.e2e":"true"')) throw new Error(`Ya existe un contenedor "${CONTAINER}" que no crearon los tests.`);
  return { running: output.endsWith("true") };
}

async function waitForDocker() {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (inside([CONTAINER, "docker", "info"], { quiet: true, allowFailure: true }).ok) return;
    await new Promise((done) => setTimeout(done, 1000));
  }
  run(["logs", "--tail", "50", CONTAINER], { allowFailure: true });
  throw new Error("El Docker de los tests no arrancó.");
}

/** Borra las apps y los datos de la corrida anterior; las imágenes quedan para la próxima. */
function resetInside() {
  sh(
    "docker ps -aq | xargs -r docker rm -fv; docker volume ls -q | xargs -r docker volume rm -f; docker network ls -q --filter type=custom | xargs -r docker network rm",
    { quiet: true },
  );
}

/** Copia los archivos que ve git, con los cambios sin commitear: no incluye bases, `.env` ni nada ignorado. */
async function copySources(from, to) {
  const listed = spawnSync("git", ["-C", from, "ls-files", "-coz", "--exclude-standard"], { encoding: "utf8", maxBuffer: 1 << 26 });
  if (listed.status !== 0) throw new Error(`No se pudo leer el repositorio ${from}: ${listed.stderr}`);
  const files = listed.stdout.split("\0").filter((file) => file && existsSync(join(from, file)));

  sh(`rm -rf ${to} && mkdir -p ${to}`);
  const pack = spawn("tar", ["-C", from, "--null", "-T", "-", "-cf", "-"], { stdio: ["pipe", "pipe", "inherit"] });
  const unpack = spawn("docker", ["exec", "-i", CONTAINER, "tar", "-xf", "-", "-C", to], { stdio: ["pipe", "inherit", "inherit"] });
  const finished = [pack, unpack].map((child) => new Promise((done, fail) => {
    child.on("error", fail);
    child.on("close", (code) => (code === 0 ? done() : fail(new Error(`No se pudieron copiar los archivos de ${from}.`))));
  }));
  pack.stdout.pipe(unpack.stdin);
  pack.stdin.end(files.join("\0"));
  await Promise.all(finished);
}

async function up() {
  if (!existsSync(join(BACK, "docker-compose.yml"))) {
    throw new Error(`No encuentro el backend en ${BACK}. Indicá su carpeta con CRANE_BACK_DIR.`);
  }
  if (findContainer()) down();

  step("Iniciando un Docker separado");
  run([
    "run", "-d", "--privileged", "--name", CONTAINER, "--label", LABEL,
    "-v", `${CACHE}:/var/lib/docker`,
    DOCKER_IMAGE, "dockerd", "--host=unix:///var/run/docker.sock",
  ]);
  await waitForDocker();
  resetInside();

  step("Copiando el código");
  await copySources(BACK, "/src/crane-rest-api");
  await copySources(FRONT, "/src/crane-ui");

  step("Compilando e iniciando CRANE");
  inside([
    "-w", "/src/crane-rest-api",
    "-e", "CRANE_FRONT_CONTEXT=/src/crane-ui",
    "-e", `JWT_SECRET=${randomBytes(32).toString("hex")}`,
    "-e", `ADMIN_EMAIL=${ADMIN.E2E_ADMIN_EMAIL}`,
    "-e", `ADMIN_PASSWORD=${ADMIN.E2E_ADMIN_PASSWORD}`,
    CONTAINER, "docker", "compose", "up", "-d", "--build", "--wait",
  ]);

  step("Preparando las imágenes que usan los tests");
  for (const image of [...APP_IMAGES, PLAYWRIGHT_IMAGE]) {
    sh(`docker image inspect ${image} >/dev/null 2>&1 || docker pull -q ${image}`);
  }
}

/** Corre Playwright en la red del entorno: usa los mismos puertos que CRANE sin publicarlos afuera. */
async function test(args) {
  if (!findContainer()?.running) throw new Error("El entorno no está levantado: npm run e2e:up.");
  step("Ejecutando los tests");
  await copySources(E2E, "/src/e2e");
  const env = Object.entries({ ...ADMIN, CI: process.env.CI ?? "" }).flatMap(([key, value]) => ["-e", `${key}=${value}`]);
  const { ok } = inside([
    ...(process.stdout.isTTY ? ["-t"] : []),
    CONTAINER, "docker", "run", "--rm", "--init", "--network", "host", "--ipc", "host", ...env,
    "-v", "/src/e2e:/e2e", "-v", "crane-e2e-npm:/root/.npm", "-w", "/e2e", PLAYWRIGHT_IMAGE,
    "sh", "-c", 'npm ci --no-audit --no-fund --loglevel=error && npx tsc && exec npx playwright test "$@"', "playwright", ...args,
  ], { allowFailure: true });

  try {
    rmSync(RESULTS, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch (error) {
    // OneDrive puede bloquear la carpeta: no cambia el resultado de los tests.
    console.warn(`No se pudo vaciar ${RESULTS}: ${error.message}`);
  }
  run(["cp", `${CONTAINER}:/src/e2e/results/.`, RESULTS], { quiet: true, allowFailure: true });
  if (!ok) {
    sh("mkdir -p /src/logs && cd /src/crane-rest-api && for service in api frontend prometheus alertmanager opa; do docker compose logs --no-color $service > /src/logs/$service.log 2>&1; done", { allowFailure: true });
    run(["cp", `${CONTAINER}:/src/logs`, join(RESULTS, "logs")], { quiet: true, allowFailure: true });
    console.log(`\nReporte, trazas y logs en ${RESULTS}`);
  }
  return ok;
}

function down() {
  const container = findContainer();
  if (!container) return;
  step("Borrando el entorno de los tests");
  if (container.running) {
    try {
      resetInside();
    } catch (error) {
      console.warn(`No se pudieron borrar los datos; se borran al volver a iniciar. ${error.message}`);
    }
  }
  run(["rm", "-f", "-v", CONTAINER], { quiet: true });
}

function clean() {
  down();
  run(["volume", "rm", "-f", CACHE], { quiet: true });
}

const [command, ...args] = process.argv.slice(2);
const commands = {
  up,
  test: async () => { process.exitCode = (await test(args)) ? 0 : 1; },
  run: async () => {
    try {
      await up();
      process.exitCode = (await test(args)) ? 0 : 1;
    } finally {
      down();
    }
  },
  down,
  clean,
};

if (!commands[command]) {
  console.error(`Uso: node e2e/stack.mjs <${Object.keys(commands).join("|")}>`);
  process.exit(1);
}
try {
  await commands[command]();
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}
