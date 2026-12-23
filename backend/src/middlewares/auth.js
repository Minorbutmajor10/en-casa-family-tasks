import { current } from "../models/users.js";
import { check } from "./errors.js";
export async function requireUser(req, res, next) {
  const { uid, version } = req.session;
  req.user = uid && (await current(uid, version));
  check(req.user, "Inicia sesión de nuevo.", 401);
  next();
}
export function admin(req, res, next) {
  check(req.user.admin, "Solo el administrador puede hacer esto.", 403);
  next();
}
