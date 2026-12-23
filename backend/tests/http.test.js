import assert from "node:assert/strict";
import { once } from "node:events";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("rechaza secretos de sesión previsibles antes de escuchar", () => {
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      "const {sessionConfig}=await import('./backend/src/config/env.js'); sessionConfig();",
    ],
    {
      env: { ...process.env, SESSION_SECRET: "0123456789".repeat(4) },
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /SESSION_SECRET requiere un valor aleatorio/);
});

test(
  "manejo HTTP de solicitudes anónimas",
  {
    skip: !process.env.EN_CASA_ENV_FILE && "Requiere una base test aislada",
  },
  async (t) => {
    const { appEnv } = await import("../src/config/env.js");
    assert.equal(appEnv, "test", "Se requiere el entorno test.");
    const { app, store } = await import("../src/app.js");
    const { pool } = await import("../src/config/db.js");
    await store.onReady();
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(async () => {
      await new Promise((resolve) => server.close(resolve));
      await store.close();
      await pool.end();
    });
    const url = "http://127.0.0.1:" + server.address().port + "/api/";
    await t.test("bloquea solicitudes sin cabecera", async () => {
      const res = await fetch(url + "me");
      assert.equal(res.status, 403);
      assert.equal(res.headers.get("cache-control"), "no-store");
    });
    await t.test("distingue sesión ausente y JSON inválido", async () => {
      const headers = { "X-Family": "1", "Content-Type": "application/json" };
      const me = await fetch(url + "me", { headers });
      assert.equal(me.status, 401);
      const invalid = await fetch(url + "login", {
        method: "POST",
        headers,
        body: "{",
      });
      assert.equal(invalid.status, 400);
      assert.deepEqual(await invalid.json(), { error: "JSON inválido." });
    });
  },
);
