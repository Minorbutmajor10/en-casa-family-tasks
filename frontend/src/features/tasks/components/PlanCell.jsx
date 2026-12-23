import React from "react";
import StatusBadge from "./StatusBadge";
export default function PlanCell({ entries }) {
  if (!entries.length)
    return (
      <td className="unused">
        <span aria-label="No corresponde" role="img">
          —
        </span>
      </td>
    );
  return (
    <td>
      {entries.map((entry) => (
        <div key={entry.id} className="plan-entry">
          {entry.person === null ? (
            <StatusBadge status="unassigned" />
          ) : (
            <>
              <span>{entry.name}</span>
              <StatusBadge status={entry.status} />
            </>
          )}
        </div>
      ))}
    </td>
  );
}
