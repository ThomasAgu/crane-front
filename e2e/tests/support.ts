import { randomUUID } from "node:crypto";
import { test as base, expect, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";

export { expect };

const API_URL = "http://localhost:8000/api/v1";
/** Imagen de pocos MB que responde en el puerto 80. */
export const IMAGE = "traefik/whoami";

interface Named { id: number; name: string }

/** La API con la sesión de un usuario, para preparar datos y comprobar permisos. */
export class Api {
  constructor(private request: APIRequestContext, private token: string) {}

  status = async (method: string, path: string) => (await this.send(method, path)).status();

  async call<T>(method: string, path: string, data?: unknown): Promise<T> {
    const response = await this.send(method, path, data);
    if (!response.ok()) throw new Error(`${method} ${path}: ${response.status()} ${await response.text()}`);
    return response.json();
  }

  private send(method: string, path: string, data?: unknown) {
    return this.request.fetch(`${API_URL}${path}`, {
      method, data, timeout: 60_000, headers: { Authorization: `Bearer ${this.token}` },
    });
  }
}

export interface User { id: number; name: string; email: string; password: string; api: Api }

export interface Crane {
  createUser(name: string, ...roles: string[]): Promise<User>;
  /** Abre un navegador propio para el usuario, con la sesión iniciada. */
  open(user: Pick<User, "email" | "password">): Promise<Page>;
  admin: Pick<User, "email" | "password" | "api">;
}

/** Un nombre que no se repite, para que los tests no dependan de lo que dejó otro. */
export const unique = (name: string) => `${name}${randomUUID().slice(0, 8)}`;

export async function login(page: Page, { email, password }: Pick<User, "email" | "password">) {
  await page.getByLabel("Email o usuario").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
}

export const goTo = (page: Page, section: string) =>
  page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: section }).click();

/** Crea y pone en marcha una app sin pasar por el laboratorio. */
export const deployApp = (user: User, environment: Record<string, string> = {}) =>
  user.api.call<Named>("POST", "/apps/", {
    name: unique("app"), environment, services: [{ name: "web", image: IMAGE, environment }],
  });

async function authenticate(request: APIRequestContext, path: string, data: object) {
  const response = await request.post(`${API_URL}/auth/${path}`, { data });
  if (!response.ok()) throw new Error(`${path}: ${response.status()} ${await response.text()}`);
  const { access_token: token } = await response.json();
  const { user_id: id } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  return { id: id as number, api: new Api(request, token) };
}

/** La API reutiliza el id de la última app borrada, y la siguiente hereda sus alertas: esta plantilla lo ocupa. */
const reserveAppId = (admin: Api) =>
  admin.call("POST", "/apps/", {
    name: unique("reserva"), is_template: true, services: [{ name: "web", image: IMAGE }],
  });

async function removeApps(admin: Api, user: User) {
  const published = await admin.call<Array<{ id: number; user_id: number }>>("GET", "/repository/");
  for (const item of published.filter((item) => item.user_id === user.id)) await admin.call("DELETE", `/repository/${item.id}`);
  for (const app of await user.api.call<Named[]>("GET", "/apps/")) await user.api.call("DELETE", `/apps/${app.id}`);
}

export const test = base.extend<{ crane: Crane }>({
  crane: async ({ browser, playwright }, provide) => {
    const request = await playwright.request.newContext();
    const credentials = { email: process.env.E2E_ADMIN_EMAIL!, password: process.env.E2E_ADMIN_PASSWORD! };
    const admin = { ...credentials, ...(await authenticate(request, "login", credentials)) };
    const users: User[] = [];
    const contexts: BrowserContext[] = [];

    await provide({
      admin,
      async createUser(name, ...roles) {
        const data = { full_name: unique(name), email: `${unique(name.toLowerCase())}@e2e.test`, password: "e2e-password" };
        const user = { ...data, name: data.full_name, ...(await authenticate(request, "register", data)) };
        users.push(user);
        const existing = await admin.api.call<Named[]>("GET", "/roles/");
        for (const role of roles) {
          await admin.api.call("POST", `/roles/${existing.find(({ name }) => name === role)!.id}/user/${user.id}`);
        }
        return user;
      },
      async open(user) {
        const context = await browser.newContext();
        contexts.push(context);
        const page = await context.newPage();
        await page.goto("/auth/login");
        await login(page, user);
        await page.waitForURL("**/home");
        return page;
      },
    });

    for (const context of contexts) await context.close();
    await reserveAppId(admin.api);
    for (const user of users) await removeApps(admin.api, user);
    await request.dispose();
  },
});
