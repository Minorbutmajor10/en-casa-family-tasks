import assert from "node:assert/strict";

export async function verifyPlan(page) {
  await page.getByRole("button", { name: "Plan semanal", exact: true }).click();
  const region = page.getByRole("region", { name: "Plan semanal desplazable" });
  await region.locator("tbody tr").first().waitFor();
  assert.equal(await region.locator("tbody tr").count(), 7);
  const firstDay = () =>
    region.locator("tbody time").first().getAttribute("datetime");
  const initial = await firstDay();
  await page.getByRole("button", { name: "Siguiente", exact: true }).click();
  await page.waitForFunction((day) => {
    const date = document.querySelector(".plan-scroll tbody time")?.dateTime;
    return date && date > day;
  }, initial);
  await page.getByRole("button", { name: "Semana actual" }).click();
  await page.waitForFunction(
    (day) =>
      document.querySelector(".plan-scroll tbody time")?.dateTime === day,
    initial,
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await region.focus();
  assert.ok(await region.evaluate((el) => el === document.activeElement));
  await region.blur();
}
