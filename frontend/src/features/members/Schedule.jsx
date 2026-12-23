import React, { useState } from "react";
import { Field, Select } from "../../components/ui/Form";
import MonthlyEditor from "./MonthlyEditor";
import WeeklyEditor from "./WeeklyEditor";
export function People({ members, people }) {
  return (
    <fieldset className="people-picker">
      <legend>Responsables</legend>
      {members
        .filter((m) => m.active)
        .map((member) => (
          <label className="check" key={member.id}>
            <input
              type="checkbox"
              name="people"
              value={member.id}
              defaultChecked={people?.includes(member.id) ?? false}
            />
            {member.name}
          </label>
        ))}
      <p>Sin casillas marcadas, el turno queda sin asignar.</p>
    </fieldset>
  );
}
export function readSchedule(v, fields) {
  if (v.frequency === "monthly") {
    const monthDays = JSON.parse(v.monthDays);
    if (!monthDays.length) throw Error("Elige al menos un día del mes.");
    return {
      frequency: v.frequency,
      start: v.start,
      endMonth: v.endMonth || undefined,
      monthDays,
      rotation: JSON.parse(v.rotation),
      note: v.note ?? "",
      people: [],
      weekdays: [],
    };
  }
  if (v.frequency === "weekly") {
    const slots = JSON.parse(v.slots);
    const missing = slots.findIndex((s) => !s.weekdays.length);
    if (missing >= 0)
      throw Error("Marca al menos un día en el turno " + (missing + 1) + ".");
    return {
      frequency: v.frequency,
      start: v.start,
      single: v.scope === "once",
      slots,
      people: [],
      weekdays: [],
    };
  }
  return {
    frequency: v.frequency,
    weekdays: [],
    endMonth: v.endMonth || undefined,
    monthDay: v.monthDay ? Number(v.monthDay) : undefined,
    start: v.start,
    single: v.scope === "once",
    people: fields.getAll("people").map(Number),
    note: v.note ?? "",
  };
}
export function Schedule({
  members,
  start,
  optional = false,
  future = false,
  initial,
}) {
  const [frequency, set] = useState(
    initial?.frequency ?? (optional ? "none" : "weekly"),
  );
  return (
    <>
      <Select
        label="Frecuencia"
        name="frequency"
        value={frequency}
        onChange={(e) => set(e.target.value)}
        options={[
          ...(optional ? [["none", "Programar después"]] : []),
          ["daily", "Diaria"],
          ["weekly", "Semanal"],
          ["monthly", "Mensual"],
        ]}
      />
      {frequency === "weekly" ? (
        <WeeklyEditor {...{ members, start, initial, future }} />
      ) : (
        frequency !== "none" && (
          <>
            {frequency === "monthly" ? (
              <MonthlyEditor members={members} min={start} initial={initial} />
            ) : (
              <>
                {" "}
                <Field
                  type="date"
                  label="Desde el día"
                  name="start"
                  defaultValue={initial?.start ?? start}
                  min={start}
                  max="2099-12-31"
                />
                <Select
                  label="Duración"
                  name="scope"
                  defaultValue={future || initial?.single ? "once" : "repeat"}
                  options={[
                    ["repeat", "Repetir cada semana"],
                    ["once", "Hasta el domingo de esa semana"],
                  ]}
                />
              </>
            )}
            {frequency !== "monthly" && (
              <People members={members} people={initial?.people} />
            )}
            {!optional && (
              <Field
                label="Nota común"
                defaultValue={initial?.note}
                name="note"
                required={false}
                maxLength={500}
              />
            )}
          </>
        )
      )}
    </>
  );
}
