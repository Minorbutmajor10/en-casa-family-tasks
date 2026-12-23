import mysql from "mysql2/promise";
import { readFileSync, readdirSync } from "node:fs";
import { options, database } from "../src/config/db.js";
import { requireDedicatedAccount } from "../src/config/env.js";

requireDedicatedAccount();
const db = await mysql.createConnection({ ...options, database });
const lock = database + ":migrations";
try {
  const [[row]] = await db.execute("SELECT GET_LOCK(SHA2(?, 256), 10) AS ok", [
    lock,
  ]);
  if (row.ok !== 1) throw Error("No se pudo reservar el acceso a migraciones.");
  const [existing] = await db.execute(
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema=?",
    [database],
  );
  if (existing.length && !existing.some((t) => t.name === "family_migrations"))
    throw Error(
      "Base existente sin registro de migraciones. Revisa su origen.",
    );
  await db.query(
    "CREATE TABLE IF NOT EXISTS family_migrations(name VARCHAR(100) PRIMARY KEY)",
  );
  const folder = new URL("./migrations/", import.meta.url);
  for (const file of readdirSync(folder)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    const [done] = await db.execute(
      "SELECT name FROM family_migrations WHERE name=?",
      [file],
    );
    if (done.length) continue;
    for (const sql of readFileSync(new URL(file, folder), "utf8").split(";"))
      if (sql.trim()) await db.query(sql);
    await db.execute("INSERT INTO family_migrations VALUES(?)", [file]);
    console.log("Migración aplicada", file);
  }
  console.log("Esquema al día.");
} finally {
  await db.end();
}
