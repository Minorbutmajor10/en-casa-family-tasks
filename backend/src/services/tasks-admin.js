import { transaction } from "../config/db.js";
import { check } from "../middlewares/errors.js";
import { today } from "./dates.js";
import { saveTask, activeTaskPlans, syncPendingText } from "../models/admin.js";
import { replacePeriod } from "../models/schedule.js";
import { retire, snapshot } from "../models/calendar.js";
import { createSchedule } from "./admin.js";
export const task = (v) =>
  transaction(async (db) => {
    if (v.id) await snapshot(db, v.id, today());
    const [result] = await saveTask(db, v);
    check(result.affectedRows, "Tarea inexistente.");
    if (v.schedule) {
      check(v.active, "Activa la tarea para programarla.");
      const schedule = { ...v.schedule, task: v.id ?? result.insertId };
      if (v.id) {
        check(schedule.start >= today(), "Elige una fecha desde hoy.");
        await replacePeriod(db, schedule);
      }
      await createSchedule(db, schedule);
    }
    if (v.id) {
      const plans = await activeTaskPlans(db, v.id, today());
      for (const plan of plans) {
        if (!v.active) await retire(db, plan.id, today());
        else await syncPendingText(db, plan.id, v, today());
      }
    }
    return { id: v.id || result.insertId };
  });
