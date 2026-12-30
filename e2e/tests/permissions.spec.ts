import { expect, goTo, test, unique } from "./support.js";

test("un rol nuevo da y quita acceso al aplicar sus permisos", async ({ crane }) => {
  const user = await crane.createUser("Ayudante");
  const role = unique("Moderador ");
  // Aprobar algo que no existe: 403 sin el permiso, 404 con el permiso.
  const approve = () => user.api.status("POST", "/repository/999999/approve");

  const userPage = await crane.open(user);
  await goTo(userPage, "Repositorio");
  const pending = userPage.getByRole("button", { name: "Pendientes" });
  await expect(userPage.getByRole("heading", { name: "Repositorio", exact: true })).toBeVisible();
  await expect(pending).toBeHidden();

  const admin = await crane.open(crane.admin);
  await goTo(admin, "Administración");
  await admin.getByRole("tab", { name: "Roles" }).click();
  await admin.getByLabel("Nombre del nuevo rol").fill(role);
  await admin.getByRole("button", { name: "Crear rol" }).click();
  await expect(admin.getByText("El rol se creó correctamente.")).toBeVisible();

  await admin.getByRole("tab", { name: "Usuarios" }).click();
  await admin.getByLabel("Buscar usuarios").fill(user.email);
  await admin.getByRole("button", { name: `Agregar un rol a ${user.name}` }).click();
  await admin.getByRole("menuitem", { name: role }).click();
  await expect(admin.getByRole("row", { name: user.name })).toContainText(role);

  await admin.getByRole("tab", { name: "Permisos" }).click();
  await admin.getByLabel("Rol", { exact: true }).selectOption(role);
  const permission = admin.getByRole("checkbox", { name: "Moderación del repositorio, ver" });
  const apply = async () => {
    await expect(admin.getByText("Guardaste cambios que todavía no se aplican.")).toBeVisible();
    await admin.getByRole("button", { name: "Aplicar cambios" }).click();
    await expect(admin.getByText("Los cambios se guardan al marcar y se usan al aplicarlos.")).toBeVisible();
  };

  await permission.check();
  await expect(admin.getByText("Guardaste cambios que todavía no se aplican.")).toBeVisible();
  expect(await approve()).toBe(403);
  await apply();
  expect(await approve()).toBe(404);
  await userPage.reload();
  await pending.click();
  await expect(userPage.getByRole("button", { name: "Volver al repositorio" })).toBeVisible();

  await permission.uncheck();
  await apply();
  expect(await approve()).toBe(403);
  await userPage.reload();
  await expect(userPage.getByRole("heading", { name: "Repositorio", exact: true })).toBeVisible();
  await expect(pending).toBeHidden();
});
