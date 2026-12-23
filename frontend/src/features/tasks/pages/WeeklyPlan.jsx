import React from "react";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { useWeeklyPlan } from "../hooks/useWeeklyPlan";
import { dateAtLima, rangeFormat } from "../plan";
import StatusBadge from "../components/StatusBadge";
import PlanTable from "../components/PlanTable";
import "../plan.css";
export default function WeeklyPlan() {
  const { plan, offset, move, update, loading, error } = useWeeklyPlan();
  const range =
    plan &&
    rangeFormat.formatRange(
      dateAtLima(plan.dates[0]),
      dateAtLima(plan.dates[6]),
    );
  return (
    <div className="weekly-plan">
      <h2 aria-live="polite">{loading ? "Cargando semana…" : range}</h2>
      <div className="bar">
        <button onClick={() => move(offset - 1)}>
          <ChevronLeft />
          Anterior
        </button>
        <button onClick={() => move(offset + 1)}>
          Siguiente
          <ChevronRight />
        </button>
        <button
          onClick={() => {
            move(0);
            if (!offset) update();
          }}
        >
          Semana actual
        </button>
        <button className="primary" onClick={update}>
          <RefreshCw />
          {error ? "Reintentar" : "Actualizar"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {plan && (
        <>
          {plan.empty && <p>Sin asignaciones para esta semana.</p>}
          {!!plan.columns.length && (
            <>
              <div className="legend">
                <StatusBadge status="CUMPLIDO" />
                <StatusBadge status="PENDIENTE" />
                <StatusBadge status="unassigned" />
                <span>— No corresponde</span>
              </div>
              <p className="plan-scroll-hint">
                Desliza la tabla hacia los lados para ver más tareas.
              </p>
              <PlanTable plan={plan} range={range} />
            </>
          )}
        </>
      )}
    </div>
  );
}
