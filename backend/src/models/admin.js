export async function saveTask(db, v) {
  if (v.id)
    return db.execute("UPDATE tasks SET title=?,detail=?,active=? WHERE id=?", [
      v.title,
      v.detail,
      v.active,
      v.id,
    ]);
  return db.execute("INSERT INTO tasks(title,detail,active) VALUES(?,?,?)", [
    v.title,
    v.detail,
    v.active,
  ]);
}
export async function matchingPlans(db, task, weekday, date, monthly = null) {
  const [rows] = await db.execute(
    "SELECT * FROM plans WHERE task=? AND month_day <=> ? AND (month_day IS NOT NULL OR weekday=?) AND start<=? AND (end_date IS NULL OR end_date>=?) AND (cycle_anchor IS NULL OR MOD(DATEDIFF(?,cycle_anchor) DIV 7,cycle_weeks)=0) FOR UPDATE",
    [task, monthly, weekday, date, date, date],
  );
  return rows;
}
export async function addPlan(db, v, start, end = null) {
  return db.execute(
    "INSERT INTO plans(task,person,weekday,start,note,end_date,month_day,cycle_anchor,cycle_weeks,month_mask,month_anchor,cycle_months) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
    [
      v.task,
      v.person,
      v.weekday,
      start,
      v.note,
      end,
      v.month_day ?? null,
      v.cycle_anchor ?? null,
      v.cycle_weeks ?? 1,
      v.month_mask ?? null,
      v.month_anchor ?? null,
      v.cycle_months ?? 1,
    ],
  );
}
export async function saveMember(db, v, password) {
  if (v.id)
    return db.execute(
      "UPDATE users SET name=?,login=?,version=version+(active<>?),active=? WHERE id=?",
      [v.name, v.login, v.active, v.active, v.id],
    );
  return db.execute(
    "INSERT INTO users(name,login,password,active) VALUES(?,?,?,?)",
    [v.name, v.login, password, v.active],
  );
}

export async function activeTaskPlans(db, task, day) {
  const [plans] = await db.execute(
    "SELECT id FROM plans WHERE task=? AND (end_date IS NULL OR (end_date>=? AND end_date>=start))",
    [task, day],
  );
  return plans;
}
export function syncPendingText(db, plan, task, day) {
  return db.execute(
    "UPDATE assignments a JOIN plans p ON a.plan=p.id SET a.title=?,a.detail=CONCAT_WS(' · ',NULLIF(?,''),NULLIF(p.note,'')) WHERE a.plan=? AND a.day>=? AND a.status='PENDIENTE'",
    [task.title, task.detail, plan, day],
  );
}
export async function hasOpenWork(db, person, day) {
  const [rows] = await db.execute(
    "SELECT id FROM plans WHERE person=? AND (end_date IS NULL OR (end_date>=? AND end_date>=start)) UNION SELECT id FROM assignments WHERE person=? AND day>=? AND status='PENDIENTE'",
    [person, day, person, day],
  );
  return rows.length > 0;
}
