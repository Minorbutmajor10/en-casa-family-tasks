import { summary } from "../../lib/summary";
import React from "react";
const time = (value) =>
  value
    ? new Date(value.replace(" ", "T") + "Z").toLocaleString("es-PE", {
        timeZone: "America/Lima",
      })
    : "Pendiente";
export default function Reports({ data }) {
  const name = (id) =>
    data.members.find((m) => m.id === id)?.name || "Sin responsable";
  return (
    <>
      <p>
        Semana desde {data.start}. Refleja lo registrado por la familia. Horas
        de Lima.
      </p>
      {data.members.map((m) => {
        const rows = data.rows.filter((a) => a.person === m.id);
        const totals = summary(rows, data.today);
        return (
          <section key={m.id}>
            <h2>{m.name}</h2>
            <strong>
              {totals.done} cumplidas de {rows.length}
            </strong>
            <p>
              Hoy pendientes {totals.today} · Vencidas {totals.late} · Futuras{" "}
              {totals.future}
            </p>
          </section>
        );
      })}
      <h2>Historial semanal</h2>
      {!data.rows.length && "Sin registros."}
      {data.rows.map((a) => (
        <section key={a.id}>
          {a.day} · {a.name}
          <h3>{a.title}</h3>
          {time(a.completed)}
        </section>
      ))}
      <h2>Cambios</h2>
      {data.changes.map((c) => (
        <section key={c.id}>
          {time(c.changed)} · {name(c.actor)}
          <p>
            {c.title} del {c.day}
          </p>
          {name(c.previous_person)} {c.previous_status} → {name(c.new_person)}{" "}
          {c.new_status}
        </section>
      ))}
    </>
  );
}
