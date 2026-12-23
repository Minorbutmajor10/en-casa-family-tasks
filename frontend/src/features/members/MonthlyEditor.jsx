import React, { useState } from "react";
import { monthLabel, allDays, monthNumber } from "./months";
import { Field, Select } from "../../components/ui/Form";
import { rangeFormat } from "../tasks/plan";

function occurrence(month, day, offset = 0) {
  const [year, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, m + offset, 0, 12));
  last.setUTCDate(Math.min(day, last.getUTCDate()));
  return last;
}

export default function MonthlyEditor({ min, initial, members }) {
  const [month, setMonth] = useState((initial?.start ?? min).slice(0, 7));
  const [end, setEnd] = useState(initial?.endMonth ?? "");
  const [limited, setLimited] = useState(!!initial?.endMonth);
  const [chosen, setChosen] = useState(initial?.monthDays ?? []);
  const [all, setAll] = useState(chosen.length === 31);
  const [groups, setGroups] = useState(initial?.rotation ?? [[]]);
  const dates = all ? allDays : [...chosen].sort((a, b) => a - b);
  const day =
    dates.find(
      (d) => month !== min.slice(0, 7) || d >= Number(min.slice(-2)),
    ) ?? dates[0];
  const start = month === min.slice(0, 7) ? min : month + "-01";
  const valid = (m) => /^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(m);
  const passed =
    day &&
    valid(month) &&
    occurrence(month, day).toISOString().slice(0, 10) < start;
  const error = !dates.length
    ? "Marca al menos un día."
    : !valid(month) || start < min
      ? "Elige el mes actual o uno posterior."
      : limited && end && end < month
        ? "El mes final debe ser igual o posterior al de inicio."
        : limited &&
            valid(end) &&
            monthNumber(end) - monthNumber(month) + 1 < groups.length
          ? "Amplía el período para incluir todos los turnos o quita meses del ciclo."
          : limited && passed && end === month
            ? "Ese día ya pasó. Elige otro día o amplía el período."
            : "";
  return (
    <>
      <p>
        Elige los días que se repetirán cada mes. Para alternar responsables,
        añade un turno por mes en el orden que prefieras.
      </p>
      <Field
        type="month"
        label="Mes de inicio"
        name="startMonth"
        min={min.slice(0, 7)}
        max="2099-12"
        value={month}
        onChange={(e) => setMonth(e.target.value)}
      />
      <input type="hidden" name="start" value={start} />
      <Select
        name="daysMode"
        label="Días de cada mes"
        value={all ? "all" : "some"}
        onChange={(e) => {
          setAll(e.target.value === "all");
          if (chosen.length === 31) setChosen([]);
        }}
        options={[
          ["some", "Elegir días"],
          ["all", "Todos los días"],
        ]}
      />
      <input type="hidden" name="monthDays" value={JSON.stringify(dates)} />
      {!all && (
        <fieldset className="people-picker month-grid">
          <legend>Marca uno o varios días</legend>
          {allDays.map((d) => (
            <button
              key={d}
              data-draft-change
              type="button"
              aria-pressed={chosen.includes(d)}
              aria-label={"Día " + d}
              onClick={() =>
                setChosen(
                  chosen.includes(d)
                    ? chosen.filter((x) => x !== d)
                    : [...chosen, d],
                )
              }
            >
              {d}
            </button>
          ))}
        </fieldset>
      )}
      {!all && dates.at(-1) > 28 && (
        <p>Los días que falten en un mes corto se agrupan en su último día.</p>
      )}
      <Select
        label="Mes de fin"
        name="duration"
        value={limited ? "limited" : "forever"}
        onChange={(e) => setLimited(e.target.value === "limited")}
        options={[
          ["forever", "Indefinido"],
          ["limited", "Elegir mes de fin"],
        ]}
      />
      {limited && (
        <Field
          type="month"
          name="endMonth"
          label="Último mes incluido"
          min={month}
          max="2099-12"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
        />
      )}
      <input type="hidden" name="rotation" value={JSON.stringify(groups)} />
      {groups.map((group, i) => (
        <fieldset key={i} className="people-picker">
          <legend>
            Mes {i + 1} · {valid(month) ? monthLabel(month, i) : "Responsables"}
          </legend>
          {members
            .filter((m) => m.active)
            .map((m) => (
              <label className="check" key={m.id}>
                <input
                  name={"person-" + i}
                  type="checkbox"
                  value={m.id}
                  checked={group.includes(m.id)}
                  onChange={(e) =>
                    setGroups(
                      groups.map((g, j) =>
                        i !== j
                          ? g
                          : e.target.checked
                            ? [...g, m.id]
                            : g.filter((id) => id !== m.id),
                      ),
                    )
                  }
                />
                {m.name}
              </label>
            ))}
          {!group.length && <p>Sin asignar</p>}
          {groups.length > 1 && (
            <button
              data-draft-change
              type="button"
              onClick={() => setGroups(groups.filter((_, j) => i !== j))}
            >
              Quitar mes {i + 1}
            </button>
          )}
        </fieldset>
      ))}
      <button
        data-draft-change
        type="button"
        onClick={() => setGroups([...groups, []])}
      >
        Añadir mes a la rotación
      </button>
      <p aria-live="polite">
        {groups.length === 1
          ? "Se mantienen los mismos responsables cada mes."
          : "El ciclo se repite cada " + groups.length + " meses."}{" "}
        Cada turno cubre todos los días elegidos de ese mes.
      </p>
      <div className="monthly-preview" aria-live="polite">
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <>
            <strong>Primera fecha</strong>
            {rangeFormat.format(occurrence(month, day, passed ? 1 : 0))}
            {passed && (
              <p>
                Los días elegidos ya pasaron. El próximo mes corresponde al
                siguiente turno del ciclo.
              </p>
            )}
            <p>
              {!limited
                ? "Se repetirá cada mes hasta que cambies o desactives la tarea."
                : valid(end)
                  ? "Última fecha · " +
                    rangeFormat.format(occurrence(end, dates.at(-1)))
                  : "Elige hasta qué mes se repetirá."}
            </p>
          </>
        )}
      </div>
    </>
  );
}
