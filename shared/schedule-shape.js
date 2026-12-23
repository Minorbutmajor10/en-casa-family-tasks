const week = 7 * 86400000;
const time = (day) => Date.parse(day + "T00:00:00Z");
const monthIndex = (day) =>
  Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));
const offset = (distance, size) => ((distance % size) + size) % size;

export const scheduleWarning =
  "Esta programación combina períodos o reglas que este editor no puede representar. Consulta sus detalles antes de cambiar los turnos compatibles de forma individual.";

export function canEditSchedule(plans, today) {
  const first = plans[0];
  if (!first) return true;
  const allSame = (key) => plans.every((plan) => plan[key] === first[key]);
  if (!allSame("end_date")) return false;
  if (first.month_day) {
    if (!["month_day", "month_mask", "cycle_months", "note"].every(allSame))
      return false;
    const effective = (plan) => (plan.start < today ? today : plan.start);
    if (plans.some((plan) => effective(plan) !== effective(first)))
      return false;
    if (
      first.end_date &&
      new Date(time(first.end_date) + 86400000).getUTCDate() !== 1
    )
      return false;
    const seen = new Map();
    for (const plan of plans) {
      const phase = plan.month_anchor
        ? offset(
            monthIndex(plan.month_anchor) - monthIndex(first.month_anchor),
            first.cycle_months,
          )
        : 0;
      const people = seen.get(phase) ?? new Set();
      if (
        people.has(plan.person) ||
        people.has(null) ||
        (plan.person === null && people.size)
      )
        return false;
      people.add(plan.person);
      seen.set(phase, people);
    }
    return seen.size === (first.cycle_months ?? 1);
  }

  if (plans.some((plan) => plan.month_day) || !allSame("cycle_weeks"))
    return false;
  const weeks = first.cycle_weeks ?? 1;
  const earliest = plans
    .map((plan) => plan.cycle_anchor ?? plan.start)
    .sort()[0];
  const from = time(earliest > today ? earliest : today);
  const monday = from - ((new Date(from).getUTCDay() + 6) % 7) * 86400000;
  const seen = new Map();
  let lastPhase = 0;
  for (const plan of plans) {
    const phase = plan.cycle_anchor
      ? offset((time(plan.cycle_anchor) - monday) / week, weeks)
      : 0;
    const occurrence = monday + phase * week + (plan.weekday - 1) * 86400000;
    const next = occurrence < from ? occurrence + weeks * week : occurrence;
    if (time(plan.start) > next) return false;
    const key = phase + ":" + plan.weekday;
    const people = seen.get(key) ?? new Set();
    if (
      people.has(plan.person) ||
      people.has(null) ||
      (plan.person === null && people.size)
    )
      return false;
    people.add(plan.person);
    seen.set(key, people);
    lastPhase = Math.max(lastPhase, phase);
  }
  if (weeks !== lastPhase + 1) return false;
  if (!first.end_date) return true;
  return monday + (weeks * 7 - 1) * 86400000 === time(first.end_date);
}
