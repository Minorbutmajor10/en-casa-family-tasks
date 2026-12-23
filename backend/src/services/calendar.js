import { transaction } from "../config/db.js";
import { today, monday } from "./dates.js";
import {
  generate,
  calendar,
  record,
  lockAssignment,
} from "../models/calendar.js";
import { check } from "../middlewares/errors.js";
export const week = (input, user) =>
  transaction(async (db) => {
    const start = monday(input.day);
    await generate(db, start);
    return {
      ...(await calendar(db, start, user.admin)),
      start,
      today: today(),
    };
  });
export async function activeMember(db, id) {
  const [people] = await db.execute(
    "SELECT id FROM users WHERE id=? AND active=1",
    [id],
  );
  check(people.length, "El integrante no está disponible.");
}
export const assignment = (input, user) =>
  transaction(async (db) => {
    const a = await lockAssignment(db, input.id);
    check(a, "La asignación cambió. Actualiza la semana.", 404);
    check(
      user.admin || (!input.person && a.person === user.id),
      "Solo puedes marcar tus propias tareas.",
      403,
    );
    if (input.person) await activeMember(db, input.person);
    check(!input.status || a.person, "Primero asigna un responsable.");
    check(!input.status || a.day <= today(), "Espera a la fecha asignada.");
    const person = input.person ?? a.person;
    const correcting = a.status === "CUMPLIDO" && person !== a.person;
    check(
      !correcting || input.confirmCompleted === true,
      "Confirma la corrección de esta tarea cumplida antes de reasignarla.",
      409,
    );
    check(
      !input.confirmCompleted || correcting,
      "La asignación cambió. Vuelve a comprobar su estado.",
      409,
    );
    const status = correcting ? "PENDIENTE" : (input.status ?? a.status);
    if (status !== a.status || person !== a.person)
      await record(db, a, user.id, status, person);
    return { ok: true };
  });
