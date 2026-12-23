import { pool } from "../config/db.js";
export async function findUser(login) {
  const [rows] = await pool.execute(
    "SELECT * FROM users WHERE login=? AND active=1",
    [login],
  );
  return rows[0];
}
export async function current(id, version) {
  const [rows] = await pool.execute(
    "SELECT id,name,login,admin FROM users WHERE id=? AND version=? AND active=1",
    [id, version],
  );
  return rows[0];
}
export async function updatePassword(db, id, password) {
  await db.execute("UPDATE users SET password=?,version=version+1 WHERE id=?", [
    password,
    id,
  ]);
}
