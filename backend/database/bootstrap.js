// La provisión administrativa se hace por separado con el cliente MySQL.
import mysql from "mysql2/promise";
import { options, database } from "../src/config/db.js";
import { requireDedicatedAccount } from "../src/config/env.js";

try {
  requireDedicatedAccount();
  const db = await mysql.createConnection({ ...options, database });
  try {
    await db.query("SELECT 1");
    console.log(
      "Conexión con la cuenta dedicada verificada. Ya puedes migrar.",
    );
  } finally {
    await db.end();
  }
} catch (error) {
  console.error(
    "Verifica la configuración y provisiona la base según docs/instalacion.md.",
    error.code ?? "",
  );
  process.exitCode = 1;
}
