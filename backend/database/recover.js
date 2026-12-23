import { pool, transaction } from "../src/config/db.js";
import { requireDedicatedAccount } from "../src/config/env.js";
import { hash } from "../src/services/password.js";
import { updatePassword } from "../src/models/users.js";
import { check } from "../src/middlewares/errors.js";
import { saveCredentials, temporaryPassword } from "./accounts.js";

try {
  requireDedicatedAccount();
  const [login] = process.argv.slice(2);
  check(login, "Indica el usuario administrador: npm run recover -- usuario");
  const password = temporaryPassword();
  await transaction(async (db) => {
    const [[user]] = await db.execute(
      "SELECT id FROM users WHERE admin=1 AND active=1 AND login=? FOR UPDATE",
      [login],
    );
    check(user, "La cuenta administradora activa no existe.");
    await updatePassword(db, user.id, await hash(password));
  });
  saveCredentials("recuperacion", [{ login, password }]);
} catch (error) {
  console.error(error.code ?? error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
