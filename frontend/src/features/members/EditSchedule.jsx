import {
  canEditSchedule,
  scheduleWarning,
} from "../../../../shared/schedule-shape.js";
import React, { useState } from "react";
import { mondayOf } from "./WeeklyEditor";
import { selectedDays, rotationFor } from "./months";
import CurrentSchedule from "./CurrentSchedule";
import { Schedule } from "./Schedule";
import { plusDays, dateAtLima } from "../tasks/plan";

function describe(plans, today) {
  const groups = new Map();
  for (const plan of plans) {
    const key = plan.month_day ? "m" + plan.month_day : plan.weekday;
    if (!groups.has(key)) groups.set(key, []);
    if (plan.person) groups.get(key).push(plan.person);
  }
  const first = plans[0];
  const people = groups.values().next().value ?? [];
  const uniform = [...groups.values()].every(
    (list) =>
      list.length === people.length && list.every((id) => people.includes(id)),
  );
  const monthly = plans.some((p) => p.month_day);
  const mixed =
    !uniform ||
    (monthly && groups.size > 1) ||
    plans.some((p) => p.end_date !== first.end_date);
  const start = plans.reduce((min, p) => {
    const date = p.cycle_anchor ?? p.start;
    return date < min ? date : min;
  }, "9999-12-31");
  const from = plans.length && start > today ? start : today;
  const base = mondayOf(from);
  const slots = new Map();
  for (const p of plans) {
    if (p.month_day) continue;
    const period = p.cycle_weeks || 1;
    const distance = p.cycle_anchor
      ? (dateAtLima(p.cycle_anchor) - dateAtLima(base)) / 604800000
      : 0;
    const offset =
      p.end_date && p.cycle_anchor
        ? Math.max(0, distance)
        : ((distance % period) + period) % period;
    if (
      p.end_date &&
      p.cycle_anchor &&
      plusDays(base, offset * 7 + p.weekday - 1) < from
    )
      continue;
    const key = JSON.stringify([offset, p.weekday, p.note]);
    if (!slots.has(key))
      slots.set(key, {
        offset,
        weekdays: [p.weekday],
        people: [],
        note: p.note ?? "",
      });
    if (p.person) slots.get(key).people.push(p.person);
  }
  const ordered = [...slots.values()].sort(
    (a, b) => a.offset - b.offset || a.weekdays[0] - b.weekdays[0],
  );
  const sunday = plusDays(base, 6 + 7 * (ordered.at(-1)?.offset ?? 0));
  return {
    mixed,
    slots: ordered,
    frequency:
      monthly && plans.every((p) => p.month_day)
        ? "monthly"
        : groups.size === 7 &&
            !monthly &&
            !mixed &&
            plans.every((p) => !p.cycle_anchor && p.note === first.note)
          ? "daily"
          : "weekly",
    start: from,
    days: [...groups.keys()],
    people: mixed ? [] : people,
    endMonth: monthly ? first?.end_date?.slice(0, 7) : undefined,
    monthDays: monthly
      ? [...new Set(plans.filter((p) => p.month_day).flatMap(selectedDays))]
      : undefined,
    rotation: monthly
      ? rotationFor(
          plans.filter((p) => p.month_day),
          from,
        )
      : undefined,
    single: first?.end_date === sunday,
    note: plans.every((p) => p.note === first.note) ? first?.note : "",
  };
}
export default function EditSchedule({ plans, members, today }) {
  const [editing, setEditing] = useState(false);
  const editable = canEditSchedule(plans, today);
  const initial = editable && describe(plans, today);
  return (
    <>
      <CurrentSchedule plans={plans} members={members} />
      {!editable && <p role="status">{scheduleWarning}</p>}
      {editable && (
        <label className="check">
          <input
            type="checkbox"
            checked={editing}
            onChange={(e) => setEditing(e.target.checked)}
          />
          Modificar programación
        </label>
      )}
      {editing && editable && (
        <>
          <p>
            Al guardar, se reemplazan todos los turnos de esta tarea desde la
            fecha elegida durante el período indicado. Las marcaciones previas
            se conservan.
          </p>
          <Schedule members={members} start={today} initial={initial} />
        </>
      )}
    </>
  );
}
