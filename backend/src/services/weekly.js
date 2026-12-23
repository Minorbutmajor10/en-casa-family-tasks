import { monday, shift } from "./dates.js";
import { check } from "../middlewares/errors.js";
import { activeMember } from "./calendar.js";
import { addPlan } from "../models/admin.js";
import { linkHistory } from "../models/schedule.js";

export async function weekly(db, v) {
  check(v.frequency === "weekly", "Elige frecuencia semanal.");
  const base = monday(v.start);
  const weeks = 1 + Math.max(...v.slots.map((s) => s.offset));
  const end = v.single ? shift(base, 7 * weeks - 1) : null;
  const [tasks] = await db.execute(
    "SELECT id FROM tasks WHERE id=? AND active=1 FOR UPDATE",
    [v.task],
  );
  check(tasks.length, "Selecciona una tarea activa.");
  const [existing] = await db.execute(
    "SELECT weekday FROM plans WHERE task=? AND month_day IS NULL AND start<=? AND (end_date IS NULL OR (end_date>=start AND end_date>=?)) FOR UPDATE",
    [v.task, end ?? "9999-12-31", v.start],
  );
  const used = new Map();
  for (const slot of v.slots) {
    const anchor = shift(base, 7 * slot.offset);
    for (const person of slot.people) await activeMember(db, person);
    for (const weekday of slot.weekdays) {
      const date = shift(anchor, weekday - 1);
      check(
        !existing.some((p) => p.weekday === weekday),
        "Ya hay turnos para ese día. Edita la programación de la tarea.",
        409,
      );
      check(
        !end || date >= v.start,
        "Hay días anteriores al inicio. Cambia la semana o los días.",
      );
      const first = date < v.start ? shift(date, 7 * weeks) : date;
      check(first < "2100-01-01", "Elige fechas hasta 2099.");
      const people = used.get(date) ?? new Set();
      used.set(date, people);
      for (const person of slot.people.length ? slot.people : [null]) {
        check(
          !people.has(person) && !people.has(null) && (person || !people.size),
          "Turnos repetidos o incompatibles el " +
            date +
            ". Revisa los responsables.",
        );
        people.add(person);
        const [result] = await addPlan(
          db,
          {
            task: v.task,
            weekday,
            note: slot.note,
            person,
            cycle_anchor: anchor,
            cycle_weeks: weeks,
          },
          first,
          end,
        );
        if (v.planIds?.length) await linkHistory(db, result.insertId);
      }
    }
  }
  return { ok: true };
}
