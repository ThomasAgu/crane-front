import { expect, test } from "@playwright/test";

test("muestra el inicio de sesión", async ({ page }) => {
  await page.goto("/auth/login");
  await expect(page.getByRole("button", { name: "Iniciar sesión" })).toBeVisible();
});
