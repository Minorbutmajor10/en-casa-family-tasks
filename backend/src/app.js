import express from "express";
import session from "express-session";
import mysqlSession from "express-mysql-session";
import { pool } from "./config/db.js";
import { requireDedicatedAccount, sessionConfig } from "./config/env.js";
import { auth } from "./routes/auth.js";
import { family } from "./routes/family.js";
import { errors, check } from "./middlewares/errors.js";

requireDedicatedAccount();
export const settings = sessionConfig();
const Store = mysqlSession(session);
export const store = new Store(
  { expiration: 86400000, endConnectionOnClose: false },
  pool,
);
export const app = express();
app.disable("x-powered-by");
if (settings.trustProxy) app.set("trust proxy", "loopback");
const api = express.Router();
api.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  check(req.get("X-Family") === "1", "Solicitud inválida.", 403);
  next();
});
api.use(express.json({ limit: "12kb" }));
api.use(
  session({
    name: settings.name,
    secret: settings.secret,
    store,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: { httpOnly: true, sameSite: "lax", secure: settings.secure },
  }),
);
api.use(auth, family);
api.use((req, res) =>
  res.status(404).json({ error: "La operación no existe." }),
);
app.use("/api", api);
app.use(errors);
