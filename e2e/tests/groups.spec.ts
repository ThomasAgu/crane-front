import { expect, goTo, test, unique } from "./support.js";

test("un profesor crea un grupo, suma a un alumno y le asigna una tarea", async ({ crane }) => {
  const professor = await crane.createUser("Profesora", "PROFESSOR");
  const student = await crane.createUser("Alumno");
  const group = unique("Grupo ");
  const task = unique("Tarea ");
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" });

  const page = await crane.open(professor);
  await goTo(page, "Grupos");
  await page.getByRole("button", { name: "Crear grupo" }).click();
  const groupForm = page.getByRole("dialog", { name: "Crear un grupo" });
  await groupForm.getByLabel("Nombre del grupo").fill(group);
  await groupForm.getByLabel("Descripción").fill("Primer cuatrimestre");
  await groupForm.getByLabel("Agregar usuarios").fill(student.email);
  await groupForm.getByRole("button", { name: student.email }).click();
  // Con la lista de sugerencias abierta, el primer clic en el botón también tiene que funcionar.
  await groupForm.getByLabel("Agregar usuarios").fill("a");
  await groupForm.getByRole("button", { name: "Crear grupo" }).click();
  await expect(page.getByRole("link", { name: group })).toBeVisible();

  await page.getByRole("button", { name: /^Tareas/ }).click();
  await page.getByRole("button", { name: "Crear tarea" }).click();
  const taskForm = page.getByRole("dialog", { name: "Nueva tarea" });
  await taskForm.getByLabel("Nombre de la tarea").fill(task);
  await taskForm.getByLabel(/^Descripción/).fill("Desplegar una app");
  await taskForm.getByRole("button", { name: "Crear tarea" }).click();
  await expect(page.getByRole("heading", { name: task })).toBeVisible();

  await page.getByRole("button", { name: /^Grupos/ }).click();
  await page.getByRole("link", { name: group }).click();
  await page.getByRole("button", { name: "Asignar tarea" }).click();
  await page.getByRole("combobox", { name: "Tarea", exact: true }).selectOption(task);
  await page.getByLabel("Publicación").fill(today);
  await page.getByLabel("Entrega").fill(today);
  await page.getByRole("button", { name: "Asignar", exact: true }).click();
  await expect(page.getByRole("heading", { name: task })).toBeVisible();

  const studentPage = await crane.open(student);
  await goTo(studentPage, "Grupos");
  await expect(studentPage.getByRole("link", { name: group })).toBeVisible();
  await expect(studentPage.getByRole("button", { name: "Crear grupo" })).toBeHidden();
  await studentPage.getByRole("button", { name: /^Tareas/ }).click();
  await expect(studentPage.getByRole("heading", { name: "Tareas", exact: true })).toBeVisible();
  await expect(studentPage.getByRole("button", { name: "Crear tarea" })).toBeHidden();
  await studentPage.getByRole("button", { name: /^Grupos/ }).click();
  await studentPage.getByRole("link", { name: group }).click();
  await expect(studentPage.getByRole("heading", { name: task })).toBeVisible();
  await expect(studentPage.getByRole("button", { name: "Asignar tarea" })).toBeHidden();
});
