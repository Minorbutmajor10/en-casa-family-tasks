import { pool, transaction } from "../src/config/db.js";
import { requireDedicatedAccount } from "../src/config/env.js";
import { schemas } from "../src/validators/input.js";
import { hash } from "../src/services/password.js";
import { check } from "../src/middlewares/errors.js";
import { saveCredentials, temporaryPassword } from "./accounts.js";

try {
  requireDedicatedAccount();
  const [login, name] = process.argv.slice(2);
  const password = temporaryPassword();
  check(
    schemas.member.safeParse({ login, name, password, active: true }).success,
    'Uso: npm run admin:init -- usuario "Nombre visible"',
  );
  await transaction(async (db) => {
    const [[{ total }]] = await db.query("SELECT COUNT(*) AS total FROM users");
    check(total === 0, "La creación inicial requiere una base sin usuarios.");
    await db.execute(
      "INSERT INTO users(name,login,password,admin) VALUES(?,?,?,1)",
      [name.trim(), login, await hash(password)],
    );
  });
  saveCredentials("admin-inicial", [{ login, password }]);
} catch (error) {
  console.error(error.code ?? error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
