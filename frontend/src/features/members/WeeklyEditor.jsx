import React, { useState, useRef } from "react";
import { Field, Select } from "../../components/ui/Form";
import { days } from "../../lib/api";
import { plusDays, dateAtLima } from "../tasks/plan";

const format = (date) => date.split("-").reverse().join("/");
const blank = (offset = 0) => ({ offset, weekdays: [], people: [], note: "" });
export const mondayOf = (date) =>
  plusDays(date, -((dateAtLima(date).getUTCDay() + 6) % 7));

function Choices({ label, options, value, change }) {
  return (
    <fieldset className="people-picker">
      <legend>{label}</legend>
      {options.map(([id, name]) => (
        <label className="check" key={id}>
          <input
            type="checkbox"
            checked={value.includes(id)}
            onChange={(e) =>
              change(
                e.target.checked
                  ? [...value, id]
                  : value.filter((n) => n !== id),
              )
            }
          />
          {name}
        </label>
      ))}
    </fieldset>
  );
}

export default function WeeklyEditor({ members, start, initial, future }) {
  const [date, setDate] = useState(initial?.start ?? start);
  const [repeat, setRepeat] = useState(!(future || initial?.single));
  const [slots, setSlots] = useState(
    initial?.slots?.length ? initial.slots : [blank()],
  );
  const last = useRef(null);
  const base = mondayOf(
    date && date <= "2099-12-31" && date >= start ? date : start,
  );
  const count = 1 + Math.max(...slots.map((s) => s.offset));
  const range = (i) =>
    "Del " +
    format(plusDays(base, i * 7)) +
    " al " +
    format(plusDays(base, i * 7 + 6));
  function append() {
    setSlots([...slots, blank(slots.at(-1).offset)]);
    requestAnimationFrame(() => last.current?.focus());
  }
  return (
    <>
      <Field
        type="date"
        name="start"
        label="Aplicar desde"
        min={start}
        max="2099-12-31"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      <strong aria-live="polite">{range(0)}</strong>
      <Select
        label="Duración"
        name="scope"
        value={repeat ? "repeat" : "once"}
        onChange={(e) => setRepeat(e.target.value === "repeat")}
        options={[
          ["repeat", "Repetir en bucle"],
          ["once", "Solo las semanas indicadas"],
        ]}
      />
      <p aria-live="polite">
        {repeat
          ? "Se repite cada " +
            (count === 1 ? "semana" : count + " semanas") +
            ". Los días anteriores al inicio pasan al siguiente ciclo."
          : "Elige días desde la fecha de inicio."}{" "}
        Sin responsables, el turno queda sin asignar.
      </p>
      <input type="hidden" name="slots" value={JSON.stringify(slots)} />
      {slots.map((slot, i) => {
        const update = (patch) =>
          setSlots(slots.map((s, j) => (i === j ? { ...s, ...patch } : s)));
        const week = plusDays(base, slot.offset * 7);
        return (
          <fieldset
            className="weekly-slot"
            key={i}
            ref={i === slots.length - 1 ? last : null}
            tabIndex={-1}
          >
            <legend>Turno {i + 1}</legend>
            <Select
              label="Semana del turno"
              value={slot.offset}
              onChange={(e) => update({ offset: Number(e.target.value) })}
              options={Array.from({ length: count + 1 }, (_, j) => [
                j,
                "Semana " + (j + 1) + (j === count ? " (añadir)" : ""),
              ])}
            />
            <strong>{range(slot.offset)}</strong>
            <Choices
              label="Días"
              options={days.map((name, j) => {
                const d = plusDays(week, j);
                return [
                  j + 1,
                  name +
                    " " +
                    format(d < date && repeat ? plusDays(d, 7 * count) : d),
                ];
              })}
              value={slot.weekdays}
              change={(weekdays) => update({ weekdays })}
            />
            <Choices
              label="Responsables"
              options={members
                .filter((m) => m.active)
                .map((m) => [m.id, m.name])}
              value={slot.people}
              change={(people) => update({ people })}
            />
            <Field
              label="Nota del turno (opcional)"
              required={false}
              maxLength={500}
              value={slot.note}
              onChange={(e) => update({ note: e.target.value })}
            />
            {slots.length > 1 && (
              <button
                data-draft-change
                type="button"
                onClick={() => setSlots(slots.filter((_, j) => i !== j))}
              >
                Quitar turno {i + 1}
              </button>
            )}
          </fieldset>
        );
      })}
      <button data-draft-change type="button" onClick={append}>
        Seguir asignando
      </button>
      <p>
        Elige la misma semana para repartir días o añade otra para rotar. Pulsa
        Guardar para confirmar todos los turnos.
      </p>
    </>
  );
}
