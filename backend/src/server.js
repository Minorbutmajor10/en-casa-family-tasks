import express from "express";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { app, store } from "./app.js";
import { apiHost, apiPort, homeHost, homePort } from "./config/env.js";
import { pool } from "./config/db.js";

const home = process.argv.includes("--home");
const host = home ? homeHost : apiHost;
const port = home ? homePort : apiPort;
if (home) {
  const dist = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
  if (!existsSync(dist + "index.html"))
    throw Error("Ejecuta npm run build primero.");
  app.use(express.static(dist));
}
await store.onReady();
const server = app.listen(port, host, () =>
  console.log("En Casa escucha en el puerto " + port),
);
server.once("error", async (error) => {
  console.error(error.code ?? "No se pudo abrir el servidor.");
  await store.close();
  await pool.end();
  process.exitCode = 1;
});
