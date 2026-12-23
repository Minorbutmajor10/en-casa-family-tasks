import { transaction, pool } from "../../src/config/db.js";
import { appEnv, requireDedicatedAccount } from "../../src/config/env.js";
import { hash } from "../../src/services/password.js";
import { today, monday, shift } from "../../src/services/dates.js";
import { addPlan } from "../../src/models/admin.js";
import { generate, record } from "../../src/models/calendar.js";
import { check } from "../../src/middlewares/errors.js";
import { temporaryPassword, saveCredentials } from "../accounts.js";
import demo from "./demo.js";
import { family } from "./family.js";

try {
  requireDedicatedAccount();
  const [arg] = process.argv.slice(2);
  check(
    arg === "--demo" || arg === "--family",
    "Indica npm run demo o npm run seed -- --family.",
  );
  const demoMode = arg === "--demo";
  check(
    !demoMode || appEnv === "demo",
    "La semilla demo requiere APP_ENV=demo y una base con sufijo _demo.",
  );
  const mode = demoMode ? "demo" : "family";
  const credentials = await transaction(async (db) => {
    const [loaded] = await db.query("SELECT name FROM seeds");
    if (loaded.length) {
      check(loaded[0].name === mode, "Usa una base vacía para otra carga.");
      console.log("La semilla ya está aplicada.");
      return [];
    }
    const [[{ populated }]] = await db.query(
      "SELECT EXISTS(SELECT 1 FROM users) OR EXISTS(SELECT 1 FROM tasks) OR EXISTS(SELECT 1 FROM plans) OR EXISTS(SELECT 1 FROM assignments) OR EXISTS(SELECT 1 FROM changes) AS populated",
    );
    check(
      !populated,
      "La instalación tiene datos. La semilla solo admite una base vacía.",
    );
    const { people, tasks } = demoMode ? demo : family();
    const ids = new Map();
    const accounts = [];
    for (const [index, name] of people.entries()) {
      const login = name
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/\s+/g, "-");
      const password = temporaryPassword();
      const [result] = await db.execute(
        "INSERT INTO users(name,login,password,admin) VALUES(?,?,?,?)",
        [name, login, await hash(password), index === 0],
      );
      ids.set(name, result.insertId);
      accounts.push({ login, password });
    }
    const start = demoMode ? shift(monday(today()), -7) : today();
    for (const [title, detail, plans] of tasks) {
      const [task] = await db.execute(
        "INSERT INTO tasks(title,detail) VALUES(?,?)",
        [title, detail],
      );
      for (const [weekday, name, note] of plans) {
        check(
          !name || ids.has(name),
          "Un turno hace referencia a una persona ausente.",
        );
        await addPlan(
          db,
          { task: task.insertId, weekday, person: ids.get(name) ?? null, note },
          start,
        );
      }
    }
    if (demoMode) {
      const [task] = await db.execute(
        "INSERT INTO tasks(title,detail) VALUES(?,?)",
        ["Actualizar el calendario", "Revisa las actividades de la semana."],
      );
      for (const [phase, name] of people.entries()) {
        const anchor = shift(start, phase * 7);
        await addPlan(
          db,
          {
            task: task.insertId,
            weekday: 5,
            person: ids.get(name),
            note: "",
            cycle_anchor: anchor,
            cycle_weeks: people.length,
          },
          anchor,
        );
      }
      const week = monday(today());
      await generate(db, start);
      await generate(db, week);
      const [rows] = await db.execute(
        "SELECT * FROM assignments WHERE person IS NOT NULL AND day<=? ORDER BY day DESC,id LIMIT 4",
        [today()],
      );
      for (const row of rows)
        await record(db, row, row.person, "CUMPLIDO", row.person);
    }
    await db.execute("INSERT INTO seeds VALUES(?)", [mode]);
    return accounts;
  });
  if (credentials.length) saveCredentials(mode + "-cuentas", credentials);
} catch (error) {
  console.error(error.code ?? error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
