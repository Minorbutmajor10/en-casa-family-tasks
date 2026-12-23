import React from "react";
const states = {
  CUMPLIDO: ["done", "Cumplido"],
  PENDIENTE: ["pending", "Pendiente"],
  unassigned: ["neutral", "Sin asignar"],
};
export default function StatusBadge({ status }) {
  const [style, label] = states[status];
  return <span className={style}>{label}</span>;
}
