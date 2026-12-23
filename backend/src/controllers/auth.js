import { sessionConfig } from "../config/env.js";
import { authenticate } from "../services/auth.js";
import { today } from "../services/dates.js";
import { promisify } from "node:util";
export async function login(req, res) {
  const user = await authenticate(req.input.login, req.input.password);
  await promisify(req.session.regenerate.bind(req.session))();
  Object.assign(req.session, { uid: user.id, version: user.version });
  if (req.input.remember)
    req.session.cookie.maxAge = sessionConfig().days * 86400000;
  res.json({ ok: true });
}
export async function logout(req, res) {
  await promisify(req.session.destroy.bind(req.session))();
  const { name, secure } = sessionConfig();
  res
    .clearCookie(name, { httpOnly: true, sameSite: "lax", secure })
    .json({ ok: true });
}
export function me(req, res) {
  res.json({ ...req.user, today: today() });
}
