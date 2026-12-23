export function plusDays(day, count) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
export function buildPlan({ start, today, columns, rows }) {
  const dates = Array.from({ length: 7 }, (_, i) => plusDays(start, i));
  const grid = new Map(
    dates.map((day) => [day, new Map(columns.map((task) => [task.id, []]))]),
  );
  let empty = true;
  for (const entry of rows) {
    const cell = grid.get(entry.day)?.get(entry.task);
    if (cell) {
      cell.push(entry);
      empty = false;
    }
  }
  return { dates, today, columns, grid, empty };
}
export const dateAtLima = (day) => new Date(day + "T12:00:00Z");
export const rangeFormat = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Lima",
});
export const shortFormat = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  timeZone: "America/Lima",
});
