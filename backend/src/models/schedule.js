import {
  canEditSchedule,
  scheduleWarning,
} from "../../../shared/schedule-shape.js";
import { monthlyMatch } from "./monthly.js";
import { addPlan } from "./admin.js";
import { retire } from "./calendar.js";
import { monday, shift, today } from "../services/dates.js";
import { check } from "../middlewares/errors.js";

export async function replacePeriod(
  db,
  { task, start, single, planIds, slots },
) {
  const [plans] = await db.execute(
    "SELECT * FROM plans WHERE task=? AND (end_date IS NULL OR (end_date>=start AND end_date>=?)) FOR UPDATE",
    [task, today()],
  );
  check(
    planIds &&
      planIds.length === plans.length &&
      plans.every((p) => planIds.includes(p.id)),
    "Los turnos cambiaron. Actualiza la página antes de editar.",
    409,
  );
  check(canEditSchedule(plans, today()), scheduleWarning, 409);
  const resume = single
    ? shift(
        monday(start),
        7 * (slots ? 1 + Math.max(...slots.map((s) => s.offset)) : 1),
      )
    : null;
  for (const plan of plans) {
    if (
      (plan.end_date && plan.end_date < start) ||
      (resume && plan.start >= resume)
    )
      continue;
    if (resume && (!plan.end_date || plan.end_date >= resume)) {
      const [tail] = await addPlan(db, plan, resume, plan.end_date);
      await db.execute(
        "UPDATE assignments SET plan=? WHERE plan=? AND day>=?",
        [tail.insertId, plan.id, resume],
      );
    }
    await retire(db, plan.id, start);
  }
}

// Conserva la misma asignación y su auditoría si el nuevo turno coincide.
export async function linkHistory(db, id) {
  await db.execute(
    `UPDATE assignments a JOIN plans oldPlan ON oldPlan.id=a.plan
 JOIN plans nextPlan ON nextPlan.id=? AND nextPlan.task=oldPlan.task
 SET a.plan=nextPlan.id
 WHERE a.day>oldPlan.end_date AND a.day>=nextPlan.start
 AND (nextPlan.end_date IS NULL OR a.day<=nextPlan.end_date)
 AND (nextPlan.cycle_anchor IS NULL OR MOD(DATEDIFF(a.day,nextPlan.cycle_anchor) DIV 7,nextPlan.cycle_weeks)=0)
 AND (oldPlan.person <=> nextPlan.person)
 AND ((nextPlan.month_day IS NULL AND WEEKDAY(a.day)+1=nextPlan.weekday)
 OR ${monthlyMatch("nextPlan", "a.day")})`,
    [id],
  );
}
