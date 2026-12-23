import { transaction } from "../config/db.js";
import { check } from "../middlewares/errors.js";
import { today } from "./dates.js";
import { saveMember, hasOpenWork } from "../models/admin.js";
import { updatePassword } from "../models/users.js";
import { hash } from "./password.js";
export const member = (v, user) =>
  transaction(async (db) => {
    check(v.id || v.password, "Falta la contraseña.");
    check(
      v.id !== user.id || (v.active && !v.password),
      "Usa Mi cuenta para cambiar tu contraseña.",
    );
    if (v.id && !v.active) {
      check(
        !(await hasOpenWork(db, v.id, today())),
        "Reasigna primero sus turnos y pendientes de hoy en adelante.",
      );
    }
    const password = v.password ? await hash(v.password) : null;
    const [result] = await saveMember(db, v, password);
    check(result.affectedRows, "Cuenta inexistente.");
    if (v.id && password) await updatePassword(db, v.id, password);
    return { id: v.id || result.insertId };
  });
