import { transaction } from "../config/db.js";
import { check } from "../middlewares/errors.js";
import { today, monday, shift } from "./dates.js";
import { monthlyRotation } from "./monthly.js";
import { weekly } from "./weekly.js";
import { matchingPlans, addPlan } from "../models/admin.js";
import { linkHistory } from "../models/schedule.js";
import { retire } from "../models/calendar.js";
import { activeMember } from "./calendar.js";
export const schedule = (v) => transaction((db) => createSchedule(db, v));
export async function createSchedule(db, v) {
  check(v.start >= today(), "Elige una fecha desde hoy.");
  check(
    !v.endMonth || v.frequency === "monthly",
    "El mes final solo se usa en tareas mensuales.",
  );
  if (v.rotation || v.monthDays) return monthlyRotation(db, v);
  if (v.slots) return weekly(db, v);
  const weekdays =
    v.frequency === "daily" ? [1, 2, 3, 4, 5, 6, 7] : [...new Set(v.weekdays)];
  const monthly = v.frequency === "monthly";
  if (monthly) check(v.monthDay && !v.single, "Elige un día del mes.");
  else check(weekdays.length, "Selecciona al menos un día.");
  const start = monday(v.start);
  let until = null;
  if (monthly && v.endMonth) {
    const [year, month] = v.endMonth.split("-").map(Number);
    until = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    check(
      until >= v.start,
      "El mes final debe ser igual o posterior al de inicio.",
    );
    check(
      v.start.slice(0, 7) !== v.endMonth ||
        v.monthDay >= Number(v.start.slice(-2)),
      "Ese día ya pasó. Elige otro día o amplía el período.",
    );
  }
  const selected = monthly
    ? [1]
    : weekdays.filter((n) => !v.single || shift(start, n - 1) >= v.start);
  check(selected.length, "Esos días ya pasaron. Elige otra semana.");
  for (const weekday of selected) {
    const month_day = monthly ? v.monthDay : null;
    const date = shift(start, weekday - 1);
    const first = monthly ? v.start : date < v.start ? shift(date, 7) : date;
    const existing = await matchingPlans(db, v.task, weekday, first, month_day);
    check(
      !existing.length,
      "Ya hay un turno para ese día. Edita sus responsables.",
      409,
    );
    for (const person of v.people.length ? v.people : [0]) {
      const created = await changePlan(db, {
        ...v,
        weekday,
        month_day,
        person,
        week: first,
        from: first,
        until,
      });
      if (v.planIds?.length) await linkHistory(db, created.id);
    }
  }
  return { ok: true };
}
export const plan = (v) => transaction((db) => changePlan(db, v));
async function changePlan(db, v) {
  const now = today();
  const start = monday(v.week ?? now);
  check(start >= monday(now), "Elige la semana actual o una futura.");
  const day = v.from ?? (start < now ? now : start);
  const sunday = shift(start, 6);
  let end = v.single ? sunday : (v.until ?? null);
  let previous;
  if (v.id) {
    const [[old]] = await db.execute(
      "SELECT * FROM plans WHERE id=? FOR UPDATE",
      [v.id],
    );
    const occurrence =
      old && shift(start, (old.month_day ? v.weekday : old.weekday) - 1);
    check(
      old &&
        occurrence >= day &&
        occurrence >= old.start &&
        (!old.end_date || occurrence <= old.end_date),
      "El turno ya no está disponible en esa semana. Actualiza la lista.",
    );
    check(!old.month_mask, "Edita la rotación desde Tareas.");
    previous = old;
    // Al cambiar una sola semana, reanudar el turno original después del domingo.
    if (v.single && (!old.end_date || old.end_date > sunday)) {
      const resume = shift(sunday, 1);
      const [tail] = await addPlan(db, old, resume, old.end_date);
      await db.execute(
        "UPDATE assignments SET plan=? WHERE plan=? AND day>=?",
        [tail.insertId, v.id, resume],
      );
    } else end = old.end_date;
    await retire(db, v.id, day);
    if (v.remove) return { ok: true };
  }
  if (v.week && !v.month_day)
    check(
      shift(start, v.weekday - 1) >= day,
      "Ese día ya pasó. Elige otra semana.",
    );
  if (v.person) await activeMember(db, v.person);
  else v.person = null;
  const [tasks] = await db.execute(
    "SELECT id FROM tasks WHERE id=? AND active=1",
    [v.task],
  );
  check(tasks.length, "Selecciona una tarea activa.");
  const [duplicates] = await db.execute(
    "SELECT id FROM plans WHERE task=? AND month_day <=> ? AND (month_day IS NOT NULL OR weekday=?) AND person <=> ? AND start<=? AND (end_date IS NULL OR (end_date>=? AND end_date>=start)) AND (cycle_anchor IS NULL OR ?=1 OR MOD(DATEDIFF(?,cycle_anchor) DIV 7,cycle_weeks)=0)",
    [
      v.task,
      v.month_day ?? null,
      v.weekday,
      v.person,
      end ?? "9999-12-31",
      v.month_day ? day : shift(start, v.weekday - 1),
      v.cycle_weeks ?? 1,
      start,
    ],
  );
  check(!duplicates.length, "Ese turno ya existe.");
  const [result] = await addPlan(db, v, day, end);
  // Una excepción ya registrada sigue ocupando el turno de esa fecha.
  if (
    previous?.task === v.task &&
    (previous.month_day || previous.weekday === v.weekday)
  ) {
    await db.execute("UPDATE assignments SET plan=? WHERE plan=? AND day>=?", [
      result.insertId,
      v.id,
      day,
    ]);
  }
  return { id: result.insertId };
}

export const planGroup = (v) =>
  transaction(async (db) => {
    const start = monday(v.week);
    const date = shift(start, v.weekday - 1);
    check(date >= today(), "Elige un día desde hoy.");
    let originals = [];
    if (v.ids.length) {
      const [[source]] = await db.execute(
        "SELECT task,weekday,month_day,month_mask,cycle_anchor,cycle_weeks FROM plans WHERE id=?",
        [v.ids[0]],
      );
      check(source, "Actualiza los turnos.", 409);
      check(!source.month_mask, "Edita la rotación desde Tareas.");
      v.cycle_anchor = source.cycle_anchor;
      v.cycle_weeks = source.cycle_weeks;
      if (source.month_day) {
        const last = new Date(
          Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0),
        ).getUTCDate();
        check(
          +date.slice(-2) === Math.min(source.month_day, last),
          "Selecciona la semana del turno mensual.",
        );
        v.month_day = source.month_day;
        source.weekday = v.weekday;
      }
      originals = await matchingPlans(
        db,
        source.task,
        source.weekday,
        shift(start, source.weekday - 1),
        source.month_day,
      );
      check(
        originals.length === v.ids.length &&
          originals.every((row) => v.ids.includes(row.id)),
        "El turno cambió. Actualiza antes de editar.",
        409,
      );
    }
    const moving =
      originals.length &&
      (originals[0].task !== v.task ||
        (!v.month_day && originals[0].weekday !== v.weekday));
    if (!v.remove && (!originals.length || moving)) {
      const target = await matchingPlans(
        db,
        v.task,
        v.weekday,
        date,
        v.month_day,
      );
      check(
        !target.length,
        "Ya existe un turno para ese día. Usa Editar para cambiar sus responsables.",
        409,
      );
    }
    const selected = new Set(v.remove ? [] : v.people.length ? v.people : [0]);
    const until = originals
      .map((row) => row.end_date)
      .filter(Boolean)
      .sort()[0];
    // Conserva el turno y su historial cuando la selección no cambia.
    for (const row of originals) {
      const person = row.person ?? 0;
      const keep = selected.delete(person);
      if (keep && !moving && (v.note === undefined || row.note === v.note))
        continue;
      await changePlan(db, {
        ...v,
        id: row.id,
        person,
        remove: !keep,
        note: v.note ?? row.note,
      });
    }
    for (const person of selected) {
      await changePlan(db, { ...v, person, note: v.note ?? "", until });
    }
    return { ok: true };
  });
