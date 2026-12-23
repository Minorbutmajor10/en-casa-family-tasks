export function summary(rows, today) {
  const pending = rows.filter((a) => a.status === "PENDIENTE");
  return {
    total: rows.length,
    done: rows.length - pending.length,
    late: pending.filter((a) => a.day < today).length,
    today: pending.filter((a) => a.day === today).length,
    future: pending.filter((a) => a.day > today).length,
  };
}
