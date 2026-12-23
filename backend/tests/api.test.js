import {
  rotationFor,
  selectedDays,
} from "../../frontend/src/features/members/months.js";
import { buildPlan } from "../../frontend/src/features/tasks/plan.js";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { canEditSchedule } from "../../shared/schedule-shape.js";
import { today, monday, shift } from "../src/services/dates.js";
import { hash } from "../src/services/password.js";
import { summary } from "../../frontend/src/lib/summary.js";
test("al editar se conserva el orden desde el mes actual", () => {
  const plans = [1, 2, 3].map((person) => ({
    person,
    month_anchor: "2026-" + (person + 9) + "-01",
    cycle_months: 3,
  }));
  assert.deepEqual(rotationFor(plans, "2027-02-01"), [[2], [3], [1]]);
  assert.deepEqual(selectedDays({ month_mask: 1073741825 }), [1, 31]);
});
test("lunes y domingo entre años", () => {
  assert.equal(monday("2027-01-03"), "2026-12-28");
});
test("distingue vencimientos", () => {
  const rows = ["01", "02", "03", "04"].map((day) => ({
    day,
    status: day === "01" ? "CUMPLIDO" : "PENDIENTE",
  }));
  assert.deepEqual(summary(rows, "03"), {
    total: 4,
    done: 1,
    late: 1,
    today: 1,
    future: 1,
  });
});
test("protege planes con períodos diferentes", () => {
  const day = "2027-01-04";
  const plan = {
    start: day,
    end_date: null,
    weekday: 1,
    person: 1,
    cycle_weeks: 1,
  };
  assert.equal(canEditSchedule([plan], day), true);
  assert.equal(
    canEditSchedule(
      [plan, { ...plan, weekday: 3, end_date: "2027-01-10" }],
      day,
    ),
    false,
  );
});
test(
  "API y permisos con MySQL",
  {
    skip:
      !process.env.EN_CASA_ENV_FILE &&
      "Define EN_CASA_ENV_FILE con un entorno test aislado",
  },
  async (t) => {
    const { appEnv } = await import("../src/config/env.js");
    assert.equal(
      appEnv,
      "test",
      "Las pruebas solo usan un esquema aislado con sufijo _test.",
    );
    const { pool } = await import("../src/config/db.js");
    const { app, store } = await import("../src/app.js");
    await store.onReady();
    const db = await pool.getConnection();
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(async () => {
      server.close();
      await db.rollback();
      db.release();
      await store.close();
      await pool.end();
    });
    await db.beginTransaction();
    // La API usa la misma conexión sin confirmar los cambios de la prueba.
    const scoped = {
      execute: db.execute.bind(db),
      query: db.query.bind(db),
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
    };
    pool.getConnection = async () => scoped;
    pool.execute = scoped.execute;
    const request = async (path, body, cookie = "", expected = 200) => {
      const res = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + path,
        {
          method: body ? "POST" : "GET",
          headers: {
            cookie,
            "Content-Type": "application/json",
            "X-Family": "1",
          },
          body: body ? JSON.stringify(body) : undefined,
        },
      );
      const data = await res.json();
      assert.equal(res.status, expected, path + " " + (data.error || ""));
      return { ...data, cookie: res.headers.get("set-cookie")?.split(";")[0] };
    };
    const password = randomUUID();
    async function account(admin) {
      const login = randomUUID();
      const [row] = await db.execute(
        "INSERT INTO users(name,login,password,admin) VALUES(?,?,?,?)",
        [login, login, await hash(password), admin],
      );
      const { cookie } = await request("login", {
        login,
        password,
        remember: true,
      });
      return { id: row.insertId, cookie, login };
    }
    const admin = await account(true);
    const member = await account(false);
    await request(
      "member",
      {
        name: "Ejemplo",
        login: "otro-" + randomUUID().slice(0, 8),
        active: true,
        password,
      },
      member.cookie,
      403,
    );
    const newAccount = {
      login: "demo-" + randomUUID().slice(0, 8),
      name: "Ejemplo",
      active: true,
      password,
    };
    const added = await request("member", newAccount, admin.cookie);
    const otherLogin = await request("login", {
      login: newAccount.login,
      password,
      remember: false,
    });
    await request(
      "member",
      {
        ...newAccount,
        id: added.id,
        password: undefined,
        name: "Ejemplo actualizado",
      },
      admin.cookie,
    );
    const updatedMember = await request("me", null, otherLogin.cookie);
    assert.equal(updatedMember.name, "Ejemplo actualizado");
    await request(
      "task",
      { title: "", detail: "", active: true },
      admin.cookie,
      400,
    );
    await request("inexistente", null, admin.cookie, 404);
    const task = { title: randomUUID(), detail: "Texto", active: true };
    await request("task", task, member.cookie, 403);
    const { id } = await request("task", task, admin.cookie);
    const plan = {
      task: id,
      person: admin.id,
      weekday: new Date(today()).getUTCDay() || 7,
      note: "",
    };
    const scheduleStart = monday(shift(today(), 14));
    async function scheduledTask(
      frequency,
      weekdays = [],
      start = scheduleStart,
    ) {
      const schedule = {
        start,
        frequency,
        weekdays,
        people: [member.id],
        monthDay: 31,
      };
      const created = await request(
        "task",
        { ...task, title: randomUUID(), schedule },
        admin.cookie,
      );
      return created.id;
    }
    const daily = await scheduledTask("daily");
    const weekly = await scheduledTask("weekly", [1, 3]);
    const sunday = await scheduledTask("weekly", [7]);
    const monthly = await scheduledTask("monthly", [], "2096-01-01");
    const weekData = await request(
      "week?day=" + scheduleStart,
      null,
      member.cookie,
    );
    const taskDays = (taskId) =>
      weekData.rows.filter((a) => a.task === taskId).map((a) => a.day);
    assert.equal(taskDays(daily).length, 7);
    assert.deepEqual(taskDays(weekly), [
      scheduleStart,
      shift(scheduleStart, 2),
    ]);
    assert.deepEqual(taskDays(sunday), [shift(scheduleStart, 6)]);
    for (const date of ["2096-01-31", "2096-02-29", "2096-04-30"]) {
      const month = await request("week?day=" + date, null, member.cookie);
      assert.deepEqual(
        month.rows.filter((row) => row.task === monthly).map((row) => row.day),
        [date],
      );
    }
    const bounded = {
      ...task,
      title: randomUUID(),
      schedule: {
        frequency: "monthly",
        start: "2096-01-01",
        endMonth: "2096-02",
        monthDay: 31,
        people: [admin.id, member.id],
        weekdays: [],
      },
    };
    const boundedTask = await request("task", bounded, admin.cookie);
    async function monthlyRows(day) {
      const result = await request("week?day=" + day, null, admin.cookie);
      return result.rows.filter((a) => a.task === boundedTask.id);
    }
    assert.equal((await monthlyRows("2095-12-31")).length, 0);
    assert.equal((await monthlyRows("2096-01-31")).length, 2);
    assert.equal((await monthlyRows("2096-02-29")).length, 2);
    assert.equal((await monthlyRows("2096-03-31")).length, 0);
    const monthlyPlans = (
      await request("week?day=2096-01-31", null, admin.cookie)
    ).plans.filter((p) => p.task === boundedTask.id);
    bounded.schedule.planIds = monthlyPlans.map((p) => p.id);
    delete bounded.schedule.endMonth;
    await request("task", { ...bounded, id: boundedTask.id }, admin.cookie);
    assert.equal((await monthlyRows("2096-03-31")).length, 2);
    await request(
      "task",
      {
        ...bounded,
        title: randomUUID(),
        schedule: { ...bounded.schedule, endMonth: "2095-12" },
      },
      admin.cookie,
      400,
    );
    const rotating = {
      ...task,
      title: randomUUID(),
      schedule: {
        frequency: "monthly",
        start: "2096-01-01",
        endMonth: "2096-04",
        rotation: [[admin.id], [member.id], [admin.id, member.id]],
        monthDays: [1, 15, 29, 30, 31],
        weekdays: [],
        people: [],
      },
    };
    const cycle = await request("task", rotating, admin.cookie);
    async function monthlyPeople(day) {
      const result = await request("week?day=" + day, null, admin.cookie);
      return result.rows
        .filter((a) => a.task === cycle.id && a.day === day)
        .map((a) => a.person);
    }
    assert.deepEqual(await monthlyPeople("2096-01-15"), [admin.id]);
    assert.deepEqual(await monthlyPeople("2096-01-16"), []);
    assert.deepEqual(await monthlyPeople("2096-02-29"), [member.id]);
    assert.equal((await monthlyPeople("2096-03-01")).length, 2);
    assert.deepEqual(await monthlyPeople("2096-04-30"), [admin.id]);
    assert.deepEqual(await monthlyPeople("2096-05-01"), []);
    rotating.schedule.planIds = (
      await request("week?day=2096-01-15", null, admin.cookie)
    ).plans
      .filter((p) => p.task === cycle.id)
      .map((p) => p.id);
    rotating.schedule.monthDays = Array.from({ length: 31 }, (_, i) => i + 1);
    delete rotating.schedule.endMonth;
    await request("task", { ...rotating, id: cycle.id }, admin.cookie);
    assert.deepEqual(await monthlyPeople("2096-01-16"), [admin.id]);
    assert.deepEqual(await monthlyPeople("2097-02-28"), [member.id]);
    async function replace(frequency, people, single = false, expected = 200) {
      const data = await request(
        "week?day=" + scheduleStart,
        null,
        admin.cookie,
      );
      const source = data.tasks.find((t) => t.id === daily);
      const planIds = data.plans
        .filter((p) => p.task === daily)
        .map((p) => p.id);
      await request(
        "task",
        {
          ...source,
          active: true,
          schedule: {
            frequency,
            people,
            single,
            weekdays: [7],
            monthDay: 31,
            start: scheduleStart,
            planIds,
          },
        },
        admin.cookie,
        expected,
      );
    }
    const readDaily = async (day) =>
      (await request("week?day=" + day, null, member.cookie)).rows.filter(
        (a) => a.task === daily,
      );
    await replace("weekly", [admin.id], true);
    assert.deepEqual(
      (await readDaily(scheduleStart)).map((a) => a.person),
      [admin.id],
    );
    assert.equal((await readDaily(shift(scheduleStart, 7))).length, 7);
    await replace("monthly", [admin.id, member.id], false, 409);
    assert.equal((await readDaily(scheduleStart)).length, 1);
    assert.equal((await readDaily(shift(scheduleStart, 7))).length, 7);
    const rotation = {
      ...task,
      title: randomUUID(),
      schedule: {
        start: scheduleStart,
        frequency: "weekly",
        people: [],
        weekdays: [],
        slots: [
          { offset: 0, weekdays: [1], people: [admin.id] },
          { offset: 0, weekdays: [3], people: [admin.id, member.id] },
          { offset: 1, weekdays: [7], people: [member.id] },
          { offset: 2, weekdays: [5], people: [] },
        ],
      },
    };
    const rotationTask = await request("task", rotation, admin.cookie);
    async function rotationAt(n) {
      const data = await request(
        "week?day=" + shift(scheduleStart, n * 7),
        null,
        admin.cookie,
      );
      return data.rows
        .filter((r) => r.task === rotationTask.id)
        .map((r) => r.person);
    }
    assert.deepEqual(await rotationAt(0), [
      admin.id,
      ...[admin.id, member.id].sort((a, b) => a - b),
    ]);
    assert.deepEqual(await rotationAt(1), [member.id]);
    assert.deepEqual(await rotationAt(2), [null]);
    assert.deepEqual(await rotationAt(3), await rotationAt(0));
    rotation.schedule.planIds = (
      await request("week?day=" + scheduleStart, null, admin.cookie)
    ).plans
      .filter((p) => p.task === rotationTask.id)
      .map((p) => p.id);
    rotation.schedule.slots.push({
      offset: 3,
      weekdays: [7],
      people: [admin.id],
    });
    await request("task", { ...rotation, id: rotationTask.id }, admin.cookie);
    assert.deepEqual(await rotationAt(3), [admin.id]);
    assert.deepEqual(await rotationAt(4), await rotationAt(0));
    const shared = await request(
      "task",
      { ...task, title: randomUUID() },
      admin.cookie,
    );
    const group = {
      ids: [],
      task: shared.id,
      weekday: plan.weekday,
      week: today(),
      single: true,
      note: "",
      remove: false,
      people: [admin.id, member.id],
    };
    await request("planGroup", group, member.cookie, 403);
    await request("planGroup", group, admin.cookie);
    async function sharedRows() {
      const data = await request("week?day=" + today(), null, admin.cookie);
      return data.rows.filter((row) => row.task === shared.id);
    }
    const pair = await sharedRows();
    assert.equal(pair.length, 2);
    const own = pair.find((row) => row.person === member.id);
    await request(
      "assignment",
      { id: own.id, status: "CUMPLIDO" },
      member.cookie,
    );
    assert.equal(
      (await sharedRows()).find((row) => row.person === admin.id).status,
      "PENDIENTE",
    );
    group.ids = pair.map((row) => row.plan);
    group.people = [member.id];
    await request("planGroup", group, admin.cookie);
    assert.deepEqual(
      (await sharedRows()).map((row) => [row.id, row.status]),
      [[own.id, "CUMPLIDO"]],
    );
    await request("planGroup", group, admin.cookie, 409);
    group.ids = [own.plan];
    group.people.push(admin.id);
    await request("planGroup", group, admin.cookie);
    assert.equal((await sharedRows()).length, 2);
    const future = { ...plan, week: shift(today(), 14) };
    await request("plan", future, member.cookie, 403);
    await request(
      "plan",
      { ...future, week: shift(today(), -7) },
      admin.cookie,
      400,
    );
    const scheduled = await request("plan", future, admin.cookie);
    async function owners(offset) {
      const result = await request(
        "week?day=" + shift(today(), offset),
        null,
        member.cookie,
      );
      return result.rows
        .filter((row) => row.task === id)
        .map((row) => row.person);
    }
    assert.deepEqual(await owners(7), []);
    assert.deepEqual(await owners(14), [admin.id]);
    assert.deepEqual(await owners(21), [admin.id]);
    assert.deepEqual(await owners(28), [admin.id]);
    await request(
      "plan",
      {
        ...future,
        id: scheduled.id,
        week: shift(today(), 21),
        single: true,
        person: member.id,
      },
      admin.cookie,
    );
    assert.deepEqual(await owners(14), [admin.id]);
    assert.deepEqual(await owners(21), [member.id]);
    assert.deepEqual(await owners(28), [admin.id]);
    await request("task", { ...task, id, active: false }, admin.cookie);
    assert.deepEqual(await owners(21), []);
    await request("task", { ...task, id, active: true }, admin.cookie);
    const turn = await request("plan", plan, admin.cookie);
    const read = async (day) =>
      (await request("week?day=" + day, null, member.cookie)).rows.filter(
        (a) => a.title === task.title,
      );
    async function cell() {
      const data = await request("week?day=" + today(), null, member.cookie);
      assert.equal(data.plans, undefined);
      return buildPlan(data).grid.get(today()).get(id);
    }
    assert.equal((await cell())[0].status, "PENDIENTE");
    const rows = await read(today());
    assert.equal(rows.length, 1);
    const mark = { id: rows[0].id, status: "CUMPLIDO" };
    await request("assignment", mark, member.cookie, 403);
    await request(
      "assignment",
      { id: mark.id, person: member.id },
      member.cookie,
      403,
    );
    await request(
      "assignment",
      { id: mark.id, person: member.id },
      admin.cookie,
    );
    await request("assignment", mark, member.cookie);
    assert.ok((await read(today()))[0].completed);
    assert.equal((await cell())[0].status, "CUMPLIDO");
    assert.equal((await cell())[0].person, member.id);
    const updated = await request(
      "plan",
      { ...plan, id: turn.id, person: member.id },
      admin.cookie,
    );
    assert.equal((await read(today())).length, 1);
    assert.equal((await read(today()))[0].status, "CUMPLIDO");
    const yesterday = shift(today(), -1);
    await db.execute(
      "INSERT INTO assignments(plan,day,person,title,detail) VALUES(?,?,?,?,?)",
      [updated.id, yesterday, member.id, task.title, ""],
    );
    const late = (await read(yesterday)).find((row) => row.day === yesterday);
    await request(
      "assignment",
      { id: late.id, status: "CUMPLIDO" },
      member.cookie,
    );
    const saved = (await read(yesterday)).find((row) => row.id === late.id);
    assert.equal(saved.day, yesterday);
    await request(
      "assignment",
      { id: late.id, person: admin.id },
      admin.cookie,
      409,
    );
    await request(
      "assignment",
      { id: late.id, person: admin.id, confirmCompleted: true },
      member.cookie,
      403,
    );
    assert.equal(
      (await read(yesterday)).find((row) => row.id === late.id).status,
      "CUMPLIDO",
    );
    await request(
      "assignment",
      { id: late.id, person: admin.id, confirmCompleted: true },
      admin.cookie,
    );
    const corrected = (await read(yesterday)).find((row) => row.id === late.id);
    assert.equal(corrected.person, admin.id);
    assert.equal(corrected.status, "PENDIENTE");
    assert.equal(corrected.completed, null);
    const [[audit]] = await db.execute(
      "SELECT * FROM changes WHERE assignment=? ORDER BY id DESC LIMIT 1",
      [late.id],
    );
    assert.equal(audit.actor, admin.id);
    assert.equal(audit.previous_person, saved.person);
    assert.equal(audit.previous_status, "CUMPLIDO");
    assert.ok(saved.completed);

    assert.equal((await read(shift(today(), 7)))[0].status, "PENDIENTE");
    await request(
      "assignment",
      { ...mark, status: "PENDIENTE" },
      member.cookie,
    );
    await request(
      "plan",
      { ...plan, id: updated.id, remove: true },
      admin.cookie,
    );
    assert.equal(
      (await read(today())).filter((a) => a.day === today()).length,
      1,
    );
    assert.equal((await read(shift(today(), 7))).length, 0);
    await request("task", { ...task, id, active: false }, admin.cookie);
    await request(
      "member",
      {
        id: member.id,
        name: "Prueba",
        login: member.login,
        password: randomUUID(),
        active: true,
      },
      admin.cookie,
    );
    await request("me", null, member.cookie, 401);
    for (const user of [member, admin])
      await request("logout", {}, user.cookie);
    await request("me", null, admin.cookie, 401);
  },
);
