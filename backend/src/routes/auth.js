import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { validate } from "../validators/input.js";
import { login, me, logout } from "../controllers/auth.js";
import { requireUser } from "../middlewares/auth.js";
import { password } from "../services/auth.js";
import { respond } from "../controllers/family.js";
export const auth = Router();
auth.post(
  "/login",
  rateLimit({
    windowMs: 60000,
    limit: 30,
    message: { error: "Espera un minuto e inténtalo de nuevo." },
  }),
  validate("login"),
  login,
);
auth.post("/logout", logout);
auth.get("/me", requireUser, me);
auth.post("/password", requireUser, validate("password"), respond(password));
