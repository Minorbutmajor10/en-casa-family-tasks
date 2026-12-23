export const allDays = Array.from({ length: 31 }, (_, i) => i + 1);
export const selectedDays = (p) =>
  p.month_mask
    ? allDays.filter((d) => p.month_mask & (1 << (d - 1)))
    : [p.month_day];
export function monthNumber(date) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
}
export function monthLabel(month, offset = 0) {
  const n = monthNumber(month) + offset;
  return new Intl.DateTimeFormat("es-PE", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Math.floor(n / 12), n % 12, 1)));
}
export function rotationFor(plans, from) {
  const size = plans[0]?.cycle_months || 1;
  const groups = Array.from({ length: size }, () => new Set());
  for (const p of plans) {
    const index = p.month_anchor
      ? (((monthNumber(p.month_anchor) - monthNumber(from)) % size) + size) %
        size
      : 0;
    if (p.person) groups[index].add(p.person);
  }
  const end = plans[0]?.end_date;
  const remaining = end
    ? Math.max(1, monthNumber(end) - monthNumber(from) + 1)
    : size;
  return groups.slice(0, remaining).map((group) => [...group]);
}
