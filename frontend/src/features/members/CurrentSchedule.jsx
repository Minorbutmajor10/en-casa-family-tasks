import React from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { monthLabel, selectedDays } from "./months";
import { days } from "../../lib/api";
import { dateAtLima, plusDays } from "../tasks/plan";

const format = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "America/Lima",
});
const date = (value) => format.format(dateAtLima(value));

function groupPlans(plans) {
  const groups = new Map();
  for (const p of plans) {
    const key = JSON.stringify([
      p.month_day ?? p.weekday,
      !!p.month_day,
      p.month_anchor,
      p.month_mask,
      p.cycle_months,
      p.start,
      p.end_date,
      p.cycle_anchor,
      p.cycle_weeks,
      p.note,
    ]);
    if (!groups.has(key)) groups.set(key, { ...p, people: [] });
    groups.get(key).people.push(p.person);
  }
  return [...groups.values()].sort(
    (a, b) =>
      (a.month_anchor ?? "").localeCompare(b.month_anchor ?? "") ||
      (a.cycle_anchor ?? "").localeCompare(b.cycle_anchor ?? "") ||
      (a.month_day ?? a.weekday) - (b.month_day ?? b.weekday) ||
      a.start.localeCompare(b.start),
  );
}
export default function CurrentSchedule({ plans, members }) {
  const groups = groupPlans(plans);
  const names = new Map(members.map((m) => [m.id, m.name]));
  return (
    <details className="current-schedule">
      <summary>
        <CalendarDays aria-hidden="true" size={21} />
        Ver programación actual
        <ChevronDown aria-hidden="true" size={21} />
      </summary>
      {!groups.length ? (
        <p>Aún no hay turnos. Marca “Modificar programación” para añadirlos.</p>
      ) : (
        <ul>
          {groups.map((p) => (
            <li key={p.id}>
              <div className="turn-heading">
                <b>
                  {p.month_day
                    ? p.month_mask === 2147483647
                      ? "Todos los días"
                      : (selectedDays(p).length === 1 ? "Día " : "Días ") +
                        selectedDays(p).join(", ")
                    : days[p.weekday - 1]}
                </b>
                <span>
                  {p.month_day
                    ? p.cycle_months > 1
                      ? "Cada " + p.cycle_months + " meses"
                      : "Mensual"
                    : p.end_date &&
                        p.end_date < plusDays(p.start, 7 * (p.cycle_weeks || 1))
                      ? "Una vez"
                      : p.cycle_weeks > 1
                        ? "Cada " + p.cycle_weeks + " semanas"
                        : "Semanal"}
                </span>
              </div>
              <div className="turn-names">
                {p.people.map((id) => (
                  <span key={id ?? 0}>{names.get(id) ?? "Sin asignar"}</span>
                ))}
              </div>
              <div className="turn-dates">
                Desde{" "}
                {p.cycle_months > 1
                  ? monthLabel(p.month_anchor)
                  : date(p.start)}
                {p.end_date
                  ? " hasta " + date(p.end_date)
                  : " · Sin fecha de fin"}
              </div>
              {p.note && <p>{p.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
