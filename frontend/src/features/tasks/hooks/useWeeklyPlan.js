import { useState, useEffect } from "react";
import { api } from "../../../lib/api";
import { buildPlan, plusDays } from "../plan";
export function useWeeklyPlan() {
  const [offset, move] = useState(0);
  const [revision, refresh] = useState(0);
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setState({ loading: true });
    async function load() {
      const { today } = await api("me");
      const day = plusDays(today, offset * 7);
      const result = await api("week?day=" + day);
      if (live) setState({ plan: buildPlan(result) });
    }
    load().catch(() => {
      if (live)
        setState({
          error: "No se pudo cargar la semana. Comprueba la conexión.",
        });
    });
    return () => {
      live = false;
    };
  }, [offset, revision]);
  return { ...state, offset, move, update: () => refresh((n) => n + 1) };
}
