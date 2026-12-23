import { check } from "../middlewares/errors.js";
import { activeMember } from "./calendar.js";
import { addPlan } from "../models/admin.js";
import { linkHistory } from "../models/schedule.js";

export async function monthlyRotation(db, v) {
  check(
    v.frequency === "monthly" &&
      !v.single &&
      !v.slots &&
      v.rotation &&
      v.monthDays,
    "Selecciona los días y los turnos mensuales.",
  );
  const [year, month, day] = v.start.split("-").map(Number);
  const iso = (m, d) =>
    new Date(Date.UTC(year, m, d)).toISOString().slice(0, 10);
  const [y, m] = v.endMonth?.split("-").map(Number) ?? [2099, 12];
  const end = v.endMonth
    ? new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
    : null;
  const count = v.rotation.length;
  check(
    (y - year) * 12 + m - month + 1 >= count,
    "Amplía el período para incluir todos los turnos o quita meses del ciclo.",
  );
  check(
    !end ||
      end.slice(0, 7) !== v.start.slice(0, 7) ||
      Math.max(...v.monthDays) >= day,
    "Los días elegidos ya pasaron. Amplía el período.",
  );
  const [tasks] = await db.execute(
    "SELECT id FROM tasks WHERE id=? AND active=1",
    [v.task],
  );
  check(tasks.length, "Selecciona una tarea activa.");
  const [existing] = await db.execute(
    "SELECT id FROM plans WHERE task=? AND month_day IS NOT NULL AND start<=? AND (end_date IS NULL OR (end_date>=start AND end_date>=?)) FOR UPDATE",
    [v.task, end ?? "9999-12-31", v.start],
  );
  check(
    !existing.length,
    "Ya hay una programación mensual. Modifícala desde Tareas.",
    409,
  );
  const mask = v.monthDays.reduce((bits, d) => bits | (1 << (d - 1)), 0);
  for (const [i, people] of v.rotation.entries()) {
    check(
      new Set(people).size === people.length,
      "Hay responsables repetidos.",
    );
    for (const person of people.length ? people : [null]) {
      if (person) await activeMember(db, person);
      const [result] = await addPlan(
        db,
        {
          task: v.task,
          person,
          note: v.note,
          weekday: 1,
          month_day: Math.min(...v.monthDays),
          month_mask: mask,
          month_anchor: iso(month - 1 + i, 1),
          cycle_months: count,
        },
        v.start,
        end,
      );
      if (v.planIds?.length) await linkHistory(db, result.insertId);
    }
  }
  return { ok: true };
}
