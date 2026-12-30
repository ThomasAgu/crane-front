import { expect, goTo, login, test, unique } from "./support.js";

test("registra una cuenta, cierra la sesión y vuelve a entrar", async ({ page }) => {
  const user = { email: `${unique("alumna")}@e2e.test`, password: "e2e-password" };

  await page.goto("/auth/login");
  await page.getByRole("link", { name: "crear cuenta" }).click();
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Nombre de usuario").fill("Alumna");
  await page.getByLabel(/^Contraseña/).fill(user.password);
  await page.getByLabel("Repetir contraseña").fill(user.password);
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.waitForURL("**/home");

  await page.getByRole("button", { name: "Mi perfil" }).click();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.waitForURL("**/auth/login");

  await login(page, { ...user, password: "otra-contraseña" });
  await expect(page.getByText("Nombre de usuario o contraseña incorrectos")).toBeVisible();

  await login(page, user);
  await page.waitForURL("**/home");
  await goTo(page, "Repositorio");
  await expect(page.getByRole("heading", { name: "Repositorio", exact: true })).toBeVisible();
});
