import { deployApp, expect, goTo, test } from "./support.js";

test("publica una app, la aprueba un moderador y la descarga otro usuario", async ({ crane }) => {
  const author = await crane.createUser("Autor");
  const moderator = await crane.createUser("Moderador", "OPERATOR");
  const reader = await crane.createUser("Lector");
  const app = await deployApp(author, { CLAVE: "secreto-del-autor" });

  const authorPage = await crane.open(author);
  await authorPage.getByRole("button", { name: "Subir al repositorio" }).click();
  await authorPage.getByRole("button", { name: "Subir aplicación" }).click();
  await expect(authorPage.getByText("Pendiente", { exact: true })).toBeVisible();

  const tryToDelete = async () => {
    await authorPage.getByRole("button", { name: "Borrar" }).click();
    await authorPage.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
  };
  await tryToDelete();
  await expect(authorPage.getByText(/está esperando que la aprueben/)).toBeVisible();

  const readerPage = await crane.open(reader);
  await goTo(readerPage, "Repositorio");
  await expect(readerPage.getByRole("heading", { name: "Repositorio", exact: true })).toBeVisible();
  await expect(readerPage.getByRole("button", { name: `Descargar ${app.name}` })).toBeHidden();

  const moderatorPage = await crane.open(moderator);
  await goTo(moderatorPage, "Repositorio");
  await moderatorPage.getByRole("button", { name: "Pendientes" }).click();
  await moderatorPage.getByRole("article").filter({ hasText: app.name }).getByRole("button", { name: "Aprobar" }).click();
  await expect(moderatorPage.getByText("Publicación aprobada")).toBeVisible();
  await tryToDelete();
  await expect(authorPage.getByText(/está publicada en el repositorio/)).toBeVisible();

  await readerPage.reload();
  await readerPage.getByRole("button", { name: `Descargar ${app.name}` }).click();
  await readerPage.waitForURL("**/laboratory");
  await readerPage.getByRole("tab", { name: "Mis aplicaciones" }).click();
  await expect(readerPage.getByRole("button", { name: `${app.name}-copia` })).toBeVisible();

  const copies = await reader.api.call<Array<{ environment: object; services: Array<{ environment: object }> }>>("GET", "/apps/");
  expect(copies).toHaveLength(1);
  expect(copies[0].environment).toEqual({ CLAVE: "" });
  expect(copies[0].services[0].environment).toEqual({ CLAVE: "" });
});
