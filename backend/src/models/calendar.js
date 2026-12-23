import { monthlyMatch } from "./monthly.js";
import { shift, today } from "../services/dates.js";
export async function generate(db, start) {
  for (let index = 0; index < 7; index++) {
    const day = shift(start, index);
    await db.execute(
      `INSERT INTO assignments(plan,day,person,title,detail)
SELECT p.id,CAST(? AS DATE),p.person,t.title,CONCAT_WS(' · ',NULLIF(t.detail,''),NULLIF(p.note,''))
FROM plans p JOIN tasks t ON p.task=t.id CROSS JOIN (SELECT CAST(? AS DATE) AS d) target
WHERE (p.cycle_anchor IS NULL OR MOD(DATEDIFF(?,p.cycle_anchor) DIV 7,p.cycle_weeks)=0) AND ((p.month_day IS NULL AND p.weekday=?) OR ${monthlyMatch("p", "target.d")}) AND p.start<=? AND (p.end_date IS NULL OR p.end_date>=?)
ON DUPLICATE KEY UPDATE plan=assignments.plan`,
      [day, day, day, index + 1, day, day],
    );
  }
}
// Materializa días anteriores aún sin consultar antes de cambiar el texto de una actividad.
export async function snapshot(db, task, day) {
  const [plans] = await db.execute(
    "SELECT start,weekday,end_date,month_day FROM plans WHERE task=? AND start<?",
    [task, day],
  );
  const starts = new Set();
  for (const plan of plans) {
    for (
      let date = plan.start;
      date < day && (!plan.end_date || date <= plan.end_date);
      date = shift(date, 1)
    ) {
      const weekday = new Date(date).getUTCDay() || 7;
      if (plan.month_day || weekday === plan.weekday)
        starts.add(shift(date, 1 - weekday));
    }
  }
  for (const start of starts) await generate(db, start);
}
export async function calendar(db, start, admin) {
  const [members] = await db.query(
    "SELECT id,name,active,admin" + (admin ? ",login" : "") + " FROM users",
  );
  const [rows] = await db.execute(
    `SELECT a.*,p.task,COALESCE(u.name,'Sin responsable') AS name FROM assignments a JOIN plans p ON p.id=a.plan LEFT JOIN users u ON a.person=u.id WHERE day BETWEEN ? AND ? ORDER BY a.day,a.title,a.person`,
    [start, shift(start, 6)],
  );
  const [columns] = await db.query(
    "SELECT id,title FROM tasks WHERE active=1 ORDER BY id",
  );
  if (!admin) return { members, rows, columns };
  const [tasks] = await db.query("SELECT * FROM tasks ORDER BY title");
  const [plans] = await db.execute(
    "SELECT * FROM plans WHERE end_date IS NULL OR (end_date>=start AND end_date>=?) ORDER BY weekday,task",
    [today()],
  );
  const [changes] = await db.execute(
    "SELECT c.*,a.day,a.title FROM changes c JOIN assignments a ON a.id=c.assignment WHERE a.day BETWEEN ? AND ? ORDER BY c.id DESC",
    [start, shift(start, 6)],
  );
  return { members, rows, columns, tasks, plans, changes };
}
export async function retire(db, plan, day) {
  await db.execute(
    "UPDATE plans SET end_date=DATE_SUB(?,INTERVAL 1 DAY) WHERE id=?",
    [day, plan],
  );
  await db.execute(
    "DELETE FROM assignments WHERE plan=? AND day>=? AND overridden=0 AND status='PENDIENTE' AND NOT EXISTS(SELECT 1 FROM changes WHERE assignment=assignments.id)",
    [plan, day],
  );
}
export async function lockAssignment(db, id) {
  const [[assignment]] = await db.execute(
    "SELECT * FROM assignments WHERE id=? FOR UPDATE",
    [id],
  );
  return assignment;
}
export async function record(db, a, actor, status, person) {
  await db.execute(
    "INSERT INTO changes(assignment,actor,changed,previous_status,new_status,previous_person,new_person) VALUES(?,?,UTC_TIMESTAMP(),?,?,?,?)",
    [a.id, actor, a.status, status, a.person, person],
  );
  await db.execute(
    "UPDATE assignments SET overridden=IF(NOT(person <=> ?) OR overridden,1,0),person=?,completed=IF(status=?,completed,IF(?='CUMPLIDO',UTC_TIMESTAMP(),NULL)),status=? WHERE id=?",
    [person, person, status, status, status, a.id],
  );
}
