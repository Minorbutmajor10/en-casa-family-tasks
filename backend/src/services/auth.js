import { transaction } from "../config/db.js";
import { findUser, updatePassword } from "../models/users.js";
import { hash, matches } from "./password.js";
import { check } from "../middlewares/errors.js";
export async function authenticate(login, password) {
  const user = await findUser(login);
  check(
    user && (await matches(password, user.password)),
    "Usuario o contraseña incorrectos.",
    401,
  );
  return user;
}
export const password = (v, user) =>
  transaction(async (db) => {
    const [[row]] = await db.execute("SELECT password FROM users WHERE id=?", [
      user.id,
    ]);
    check(await matches(v.old, row.password), "Contraseña actual incorrecta.");
    await updatePassword(db, user.id, await hash(v.password));
    return { ok: true };
  });
