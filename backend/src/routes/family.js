import { Router } from "express";
import { requireUser, admin } from "../middlewares/auth.js";
import { validate } from "../validators/input.js";
import { respond } from "../controllers/family.js";
import { week, assignment } from "../services/calendar.js";
import { plan, planGroup, schedule } from "../services/admin.js";
import { member } from "../services/members-admin.js";
import { task } from "../services/tasks-admin.js";
export const family = Router();
family.use(requireUser);
family.get("/week", validate("week"), respond(week));
family.post("/assignment", validate("assignment"), respond(assignment));
for (const [key, service] of Object.entries({
  member,
  task,
  plan,
  planGroup,
  schedule,
}))
  family.post("/" + key, admin, validate(key), respond(service));
