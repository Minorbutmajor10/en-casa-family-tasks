import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { once } from "node:events";
import { setTimeout } from "node:timers/promises";
import { chromium } from "playwright";
import {
  appEnv,
  homeHost,
  homePort,
  sessionConfig,
} from "../src/config/env.js";
import { verifyPlan } from "./plan-browser.js";

if (
  !process.env.EN_CASA_ENV_FILE ||
  appEnv !== "demo" ||
  !["127.0.0.1", "localhost"].includes(homeHost)
)
  throw Error(
    "Usa una base _demo aislada y HOME_HOST local para las pruebas de navegador.",
  );
const { pool } = await import("../src/config/db.js");
const [[seed]] = await pool.query("SELECT name FROM seeds LIMIT 1");
assert.equal(seed?.name, "demo");
const file = process.env.DEMO_ACCOUNTS_FILE;
if (!file)
  throw Error(
    "Indica DEMO_ACCOUNTS_FILE con el archivo generado por npm run demo.",
  );
const [login, password] = readFileSync(file, "utf8")
  .trim()
  .split(/\r?\n/)[0]
  .split(" ");
const url = "http://" + homeHost + ":" + homePort;
const screenshots = process.argv.includes("--screenshots")
  ? "docs/screenshots/"
  : null;
if (screenshots) mkdirSync(screenshots, { recursive: true });

let server, browser;
async function start() {
  server = spawn(process.execPath, ["backend/src/server.js", "--home"], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  const child = server;
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(([code]) => {
      throw Error("Express terminó al iniciar (" + code + ").");
    }),
    setTimeout(12000).then(() => {
      throw Error("Express no inició dentro del plazo.");
    }),
  ]);
  assert.equal(
    (await fetch(url + "/api/me", { headers: { "X-Family": "1" } })).status,
    401,
  );
}
async function stop() {
  if (server?.exitCode === null && server?.signalCode === null) {
    const done = once(server, "exit");
    server.kill();
    await done;
  }
}
async function photo(page, name) {
  if (screenshots)
    await page.screenshot({
      path: screenshots + name + ".png",
      animations: "disabled",
      fullPage: true,
    });
}
const issues = [];
const observe = (page) => {
  page.on("pageerror", () => issues.push("Excepción de la página"));
  page.on("response", (response) => {
    if (response.status() >= 500) issues.push("HTTP " + response.status());
  });
};
try {
  await start();
  browser = await chromium.launch(
    process.env.CHROME_CHANNEL ? { channel: process.env.CHROME_CHANNEL } : {},
  );
  const context = await browser.newContext({
    viewport: { width: 1560, height: 1050 },
  });
  const page = await context.newPage();
  observe(page);
  await page.goto(url);
  await page.getByRole("heading", { name: "Bienvenido a casa" }).waitFor();
  await photo(page, "inicio");
  await page.getByLabel("Usuario", { exact: true }).fill(login);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await page.getByRole("heading", { name: "Mis tareas" }).waitFor();
  await page.locator(".task").first().waitFor();
  await photo(page, "mis-tareas");
  const { name } = sessionConfig();
  const cookies = await context.cookies();
  const cookie = cookies.find((item) => item.name === name);
  assert.ok(
    cookie?.httpOnly && cookie.expires > 0 && cookie.sameSite === "Lax",
  );
  await verifyPlan(page);
  await photo(page, "plan-semanal");
  await page.getByRole("button", { name: "Administrar", exact: true }).click();
  await page.getByRole("button", { name: "+ Crear tarea" }).waitFor();
  await photo(page, "administracion");

  await stop();
  await start();
  await page.reload();
  await page.getByRole("heading", { name: "Mis tareas" }).waitFor();
  console.log("La sesión recordada sobrevivió al reinicio de Express.");

  const mobile = await browser.newContext({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
    storageState: await context.storageState(),
  });
  const phone = await mobile.newPage();
  observe(phone);
  await phone.goto(url);
  await phone.getByRole("heading", { name: "Mis tareas" }).waitFor();
  assert.equal(
    await phone
      .locator("nav")
      .evaluate(
        (nav) => getComputedStyle(nav).gridTemplateColumns.split(" ").length,
      ),
    3,
  );

  await verifyPlan(phone);
  await photo(phone, "movil");
  await phone.getByRole("button", { name: "Administrar", exact: true }).click();
  await phone.getByRole("button", { name: "+ Crear tarea" }).click();
  await phone.locator("[name=frequency]").selectOption("monthly");
  await phone.getByRole("button", { name: "Añadir mes a la rotación" }).click();
  assert.ok(
    await phone
      .locator("dialog")
      .evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth),
  );
  phone.once("dialog", (dialog) => dialog.dismiss());
  await phone.keyboard.press("Escape");
  assert.equal(await phone.locator("dialog").isVisible(), true);
  phone.once("dialog", (dialog) => dialog.accept());
  await phone.keyboard.press("Escape");
  await phone.locator("dialog").waitFor({ state: "hidden" });

  const now = Math.floor(Date.now() / 1000);
  await pool.execute("UPDATE sessions SET expires=?", [now - 1]);
  await phone.reload();
  await phone.getByRole("heading", { name: "Bienvenido a casa" }).waitFor();
  assert.deepEqual(issues, []);
  console.log(
    "Navegador: plan, formulario mensual, expiración y revocación por vencimiento comprobados.",
  );
} finally {
  if (browser) await browser.close();
  await stop();
  await pool.end();
}
