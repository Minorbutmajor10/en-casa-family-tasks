import React, { useState, useRef, useEffect } from "react";
import { Field, Select, Form } from "../../components/ui/Form";
import { selectedDays, monthNumber } from "./months";
import { days } from "../../lib/api";
import { plusDays, rangeFormat, dateAtLima } from "../tasks/plan";
import { TaskFields, MemberFields } from "./AdminFields";
import { People, Schedule, readSchedule } from "./Schedule";
function groupPlans(plans) {
  const groups = new Map();
  for (const plan of plans) {
    const key = plan.task + "-" + plan.weekday + "-" + plan.month_day;
    if (!groups.has(key)) groups.set(key, { ...plan, ids: [], people: [] });
    const group = groups.get(key);
    group.ids.push(plan.id);
    if (plan.person) group.people.push(plan.person);
    if (group.note !== plan.note) group.note = undefined;
    if (plan.end_date && (!group.end_date || plan.end_date < group.end_date))
      group.end_date = plan.end_date;
  }
  return Array.from(groups.values());
}
const labels = { task: "Tarea", member: "Cuenta", plan: "Turno" };
export default function Admin({ data, save, user }) {
  const [kind, setKind] = useState("task");
  const [item, edit] = useState(null);
  const dialog = useRef();
  const dirty = useRef(false);
  function canClose() {
    return !dirty.current || confirm("¿Cerrar sin guardar los cambios?");
  }
  useEffect(() => {
    if (item && !dialog.current.open) dialog.current.showModal();
  }, [item]);
  const [selected, setSelected] = useState("");
  const current = data.today;
  const day = selected > current ? selected : current;
  const week = plusDays(day, -((dateAtLima(day).getUTCDay() + 6) % 7));
  const sunday = plusDays(week, 6);
  const range = rangeFormat.formatRange(dateAtLima(week), dateAtLima(sunday));
  const records =
    kind === "plan"
      ? data.plans
          .flatMap((plan) => {
            if (!plan.month_day) return [plan];
            return days.flatMap((_, i) => {
              const date = plusDays(week, i);
              if (
                plan.month_anchor &&
                (monthNumber(date) - monthNumber(plan.month_anchor)) %
                  plan.cycle_months !==
                  0
              )
                return [];
              const n = Number(date.slice(-2));
              return selectedDays(plan).some(
                (d) => d === n || (d > n && plusDays(date, 1).endsWith("-01")),
              )
                ? [{ ...plan, weekday: i + 1 }]
                : [];
            });
          })
          .filter((plan) => {
            if (!plan.weekday) return false;
            const date = plusDays(week, plan.weekday - 1);
            return (
              date >= current &&
              date >= plan.start &&
              (!plan.cycle_anchor ||
                (dateAtLima(week) - dateAtLima(plan.cycle_anchor)) %
                  (604800000 * plan.cycle_weeks) ===
                  0) &&
              (!plan.end_date || date <= plan.end_date)
            );
          })
      : data[kind + "s"];
  const rows = kind === "plan" ? groupPlans(records) : records;
  const active = (list) => list.filter((x) => x.active);
  function dayLabel(index) {
    const date = plusDays(week, index);
    return days[index] + " " + date.split("-").reverse().join("/");
  }
  const title = (v) =>
    kind === "task"
      ? v.title
      : kind === "member"
        ? v.name + " · " + v.login
        : dayLabel(v.weekday - 1) +
          (v.month_mask
            ? " · Mensual"
            : v.month_day
              ? " · Mensual (" + v.month_day + ")"
              : "") +
          " · " +
          data.tasks.find((t) => t.id === v.task)?.title +
          " · " +
          (data.members
            .filter((m) => v.people.includes(m.id))
            .map((m) => m.name)
            .join(", ") || "Sin responsable");
  async function submit(v, fields) {
    let body = { id: item.id, ...v };
    if (kind === "plan" && !item.id) {
      await save("schedule", {
        task: Number(v.task),
        ...readSchedule(v, fields),
      });
      dialog.current.close();
      return;
    }
    if (kind === "plan") {
      body = {
        ids: item.ids ?? [],
        people: fields.getAll("people").map(Number),
        weekday: Number(v.weekday),
        task: Number(v.task),
        week,
        single: v.single === "once",
        remove: !!v.remove,
        note: v.note,
      };
      if (item.ids && item.note === undefined && !v.note) delete body.note;
    } else {
      if (kind === "task") {
        body = { id: item.id, title: v.title, detail: v.detail };
        if (v.active && v.frequency && v.frequency !== "none") {
          body.schedule = readSchedule(v, fields);
          if (item.id) body.schedule.planIds = item.plans.map((p) => p.id);
        }
      }
      body.active = !!v.active;
      if (!v.password) delete body.password;
    }
    if (
      (v.remove || body.active === false || (item.id && v.password)) &&
      !confirm("¿Confirmas este cambio en " + labels[kind] + "?")
    )
      return;
    await save(kind === "plan" ? "planGroup" : kind, body);
    dialog.current.close();
  }
  return (
    <>
      <div className="bar">
        {Object.entries(labels).map(([key, value]) => (
          <button
            key={key}
            aria-pressed={kind === key}
            onClick={() => setKind(key)}
          >
            {value}s
          </button>
        ))}
      </div>
      {kind === "plan" && (
        <>
          <h2 aria-live="polite">{range}</h2>
          <div className="bar">
            <Field
              label="Semana de la fecha"
              type="date"
              min={current}
              max="2099-12-31"
              value={day}
              onChange={(e) => setSelected(e.target.value)}
            />
            <button
              disabled={week <= current}
              onClick={() => setSelected(plusDays(week, -7))}
            >
              Anterior
            </button>
            <button
              disabled={sunday >= "2099-12-31"}
              onClick={() => setSelected(plusDays(week, 7))}
            >
              Siguiente
            </button>
            <button onClick={() => setSelected("")}>Semana actual</button>
          </div>
        </>
      )}
      <button className="primary" onClick={() => edit({})}>
        + Crear {labels[kind].toLowerCase()}
      </button>
      {kind === "plan" && (
        <p>
          Edita el turno para elegir uno o varios responsables. Las
          reasignaciones puntuales de Semana tienen prioridad.
        </p>
      )}
      {!rows.length && <p>Sin registros todavía.</p>}
      {rows.map((row) => (
        <section className="task" key={row.id + "-" + row.weekday}>
          <strong>
            {title(row)}
            {row.active === 0 ? " (inactiva)" : ""}
          </strong>
          <button
            onClick={() =>
              row.month_mask
                ? (setKind("task"),
                  edit({
                    ...data.tasks.find((t) => t.id === row.task),
                    plans: data.plans.filter((p) => p.task === row.task),
                  }))
                : edit(
                    kind === "task"
                      ? {
                          ...row,
                          plans: data.plans.filter((p) => p.task === row.id),
                        }
                      : row,
                  )
            }
          >
            Editar
          </button>
        </section>
      ))}
      <dialog
        ref={dialog}
        onClose={() => {
          dirty.current = false;
          edit(null);
        }}
        onCancel={(e) => {
          if (!canClose()) e.preventDefault();
        }}
        onClick={(e) => {
          if (e.target.closest("[data-draft-change]")) dirty.current = true;
        }}
        onInput={() => {
          dirty.current = true;
        }}
        aria-labelledby="edit-title"
      >
        {item && (
          <>
            <button
              type="button"
              onClick={() => {
                if (canClose()) dialog.current.close();
              }}
            >
              Cerrar
            </button>
            <h2 id="edit-title">
              {item.id ? "Editar" : "Crear"} {labels[kind].toLowerCase()}
            </h2>
            <Form submit={submit}>
              {kind === "task" && (
                <TaskFields
                  item={item}
                  members={data.members}
                  current={current}
                />
              )}
              {kind === "member" && <MemberFields item={item} user={user} />}
              {kind === "plan" ? (
                <>
                  <p>{range}</p>
                  {!item.id ? (
                    <>
                      <Select
                        label="Actividad"
                        name="task"
                        options={active(data.tasks).map((t) => [t.id, t.title])}
                      />
                      <Schedule
                        members={data.members}
                        start={week < current ? current : week}
                        future={week > current}
                      />
                    </>
                  ) : (
                    <>
                      <Select
                        name="single"
                        label="Aplicar el cambio"
                        defaultValue={week > current ? "once" : "repeat"}
                        options={[
                          ["once", "Solo esta semana"],
                          [
                            "repeat",
                            item.end_date
                              ? "Hasta " + item.end_date
                              : "Desde esta semana en adelante",
                          ],
                        ]}
                      />
                      <Select
                        label="Actividad"
                        name="task"
                        defaultValue={item.task}
                        options={active(data.tasks).map((t) => [t.id, t.title])}
                      />
                      <Select
                        label="Día"
                        name="weekday"
                        defaultValue={item.weekday}
                        options={days
                          .map((name, i) => [i + 1, dayLabel(i)])
                          .filter(
                            ([number]) =>
                              (!item.month_day || number === item.weekday) &&
                              plusDays(week, number - 1) >= current,
                          )}
                      />
                      <People members={data.members} people={item.people} />{" "}
                      <Field
                        label={
                          item.ids && item.note === undefined
                            ? "Nota común (en blanco conserva las notas individuales)"
                            : "Nota"
                        }
                        name="note"
                        maxLength={500}
                        required={false}
                        defaultValue={item.note}
                      />
                      {item.id && (
                        <label className="check">
                          <input type="checkbox" name="remove" />
                          Quitar turno durante el período elegido
                        </label>
                      )}
                    </>
                  )}
                </>
              ) : (
                <label className="check">
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={item.active ?? true}
                  />
                  Activa
                </label>
              )}
            </Form>
          </>
        )}
      </dialog>
    </>
  );
}
