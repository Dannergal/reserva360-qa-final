const { expect, test } = require("@playwright/test");

test.describe.configure({ mode: "serial" });

test("la pantalla carga y presenta las habitaciones", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Habitaciones disponibles" })).toBeVisible();
  await expect(page.locator("#system-status")).toHaveText("Servicios operativos");
  await expect(page.locator("#room-list")).toContainText("R101");
  await expect(page.locator("#room-list")).toContainText("R102");
  await expect(page.locator("#room-list")).toContainText("R103");
});

test("la habitación no disponible no se puede seleccionar", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("#roomId option[value='R103']")).toHaveCount(0);
  await expect(page.locator("#room-list")).toContainText("No disponible");
});

test("una solicitud incompleta muestra validación nativa comprensible", async ({ page }) => {
  await page.goto("/");
  await page.locator("#customerName").fill("");

  const validationMessage = await page.locator("#customerName").evaluate(element => {
    element.reportValidity();
    return element.validationMessage;
  });

  expect(validationMessage).not.toBe("");
  expect(await page.locator("#booking-form").evaluate(form => form.checkValidity())).toBe(false);
});

test("el usuario puede completar una reserva válida y recibe confirmación", async ({ page }) => {
  await page.goto("/");
  await page.locator("#customerName").fill("Prueba UI");
  await page.locator("#roomId").selectOption("R101");
  await page.locator("#nights").fill("2");
  await page.getByRole("button", { name: "Confirmar reserva" }).click();

  await expect(page.locator("#message")).toContainText("confirmada correctamente");
});

test("la reserva confirmada deja de estar disponible y aparece en el listado", async ({ page }) => {
  await page.goto("/");
  await page.locator("#customerName").fill("Prueba UI");
  await page.locator("#roomId").selectOption("R102");
  await page.locator("#nights").fill("1");
  await page.getByRole("button", { name: "Confirmar reserva" }).click();

  await expect(page.locator("#message")).toContainText("confirmada correctamente");
  await expect(page.locator("#booking-list")).toContainText("Prueba UI");
  await expect(page.locator("#roomId option[value='R102']")).toHaveCount(0);
});
