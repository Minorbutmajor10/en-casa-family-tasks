import React, { useState } from "react";
import { Check, Undo2 } from "lucide-react";
import { Select, Form } from "../../components/ui/Form";
import { format } from "../../lib/api";
export default function Tasks({ data, user, mine, save }) {
  const [person, filter] = useState("");
  const [status, setStatus] = useState("");
  const [single, setSingle] = useState(false);
  const rows = data.rows.filter((a) =>
    mine
      ? a.person === user.id && a.day === data.day
      : (!person || a.person === +person) &&
        (!status || a.status === status) &&
        (!single || a.day === data.day),
  );
  const done = rows.filter((a) => a.status === "CUMPLIDO").length;
  return (
    <>
      {mine ? (
        <section className="progress">
          <strong>{format(data.day)}</strong>
          <p>
            {done} de {rows.length} cumplidas
          </p>
          <progress
            aria-label="Tareas cumplidas"
            value={done}
            max={rows.length || 1}
          />
        </section>
      ) : (
        <div className="bar">
          <Select
            label="Integrante"
            options={[
              ["", "Todos"],
              ...data.members.map((m) => [m.id, m.name]),
            ]}
            onChange={(e) => filter(e.target.value)}
          />
          <Select
            label="Estado"
            options={[
              ["", "Todos"],
              ["CUMPLIDO", "Cumplidas"],
              ["PENDIENTE", "Pendientes"],
            ]}
            onChange={(e) => setStatus(e.target.value)}
          />
          <label className="check">
            <input
              type="checkbox"
              onChange={(e) => setSingle(e.target.checked)}
            />
            Solo la fecha elegida
          </label>
        </div>
      )}
      {!rows.length && <p>Sin tareas para esta selección.</p>}
      {rows.map((a, i) => {
        const complete = a.status === "CUMPLIDO";
        return (
          <React.Fragment key={a.id}>
            {!mine && rows[i - 1]?.day !== a.day && <h2>{format(a.day)}</h2>}
            <section className="task">
              <div>
                <span className={complete ? "done" : "pending"}>
                  {!a.person
                    ? "Sin asignar"
                    : complete
                      ? "Cumplida"
                      : a.day < data.today
                        ? "Pendiente vencida"
                        : a.day > data.today
                          ? "Futura"
                          : "Pendiente"}
                </span>
                <h3>{a.title}</h3>
                {a.detail && <p>{a.detail}</p>}
                <strong>{a.name}</strong> · {a.day}
              </div>
              <div>
                {!!(user.admin || a.person === user.id) &&
                  !!a.person &&
                  a.day <= data.today && (
                    <Form
                      label={
                        complete ? (
                          <>
                            <Undo2 />
                            Deshacer
                          </>
                        ) : (
                          <>
                            <Check />
                            Marcar cumplida
                          </>
                        )
                      }
                      submit={() =>
                        save("assignment", {
                          id: a.id,
                          status: complete ? "PENDIENTE" : "CUMPLIDO",
                        })
                      }
                    >
                      <input type="hidden" value={a.id} readOnly />
                    </Form>
                  )}
                {!!user.admin && !mine && (
                  <details>
                    <summary>
                      {complete
                        ? "Corregir tarea cumplida"
                        : "Reasignar este día"}
                    </summary>
                    {complete && (
                      <p>
                        La corrección conserva la marcación en el historial y
                        deja la tarea pendiente para el nuevo responsable.
                      </p>
                    )}
                    <Form
                      label={
                        complete
                          ? "Confirmar corrección"
                          : "Guardar responsable"
                      }
                      submit={(v) => {
                        const person = Number(v.person);
                        if (person === a.person) return;
                        if (
                          complete &&
                          !confirm(
                            "¿Cambiar el responsable y dejar pendiente esta tarea cumplida?",
                          )
                        )
                          return;
                        return save("assignment", {
                          id: a.id,
                          person,
                          ...(complete ? { confirmCompleted: true } : {}),
                        });
                      }}
                    >
                      <Select
                        label="Responsable"
                        name="person"
                        defaultValue={a.person ?? ""}
                        options={[
                          ["", "Elige una persona"],
                          ...data.members
                            .filter((m) => m.active)
                            .map((m) => [m.id, m.name]),
                        ]}
                      />
                    </Form>
                  </details>
                )}
              </div>
            </section>
          </React.Fragment>
        );
      })}
    </>
  );
}
