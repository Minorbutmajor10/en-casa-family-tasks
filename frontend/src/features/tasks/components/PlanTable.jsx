import React from "react";
import { days } from "../../../lib/api";
import PlanCell from "./PlanCell";
import { shortFormat, dateAtLima } from "../plan";
export default function PlanTable({ plan, range }) {
  return (
    <div
      className="plan-scroll"
      role="region"
      aria-label="Plan semanal desplazable"
      tabIndex={0}
    >
      <table aria-label={"Plan del " + range}>
        <thead>
          <tr>
            <th scope="col">Día</th>
            {plan.columns.map((task) => (
              <th scope="col" key={task.id}>
                {task.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plan.dates.map((date, i) => (
            <tr key={date} className={date === plan.today ? "current-day" : ""}>
              <th scope="row">
                <span>{days[i]}</span>
                <time dateTime={date}>
                  {shortFormat.format(dateAtLima(date))}
                </time>
                {date === plan.today && <small>Hoy</small>}
              </th>
              {plan.columns.map((task) => (
                <PlanCell
                  key={task.id}
                  entries={plan.grid.get(date).get(task.id)}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
