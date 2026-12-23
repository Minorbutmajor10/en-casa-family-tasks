import React, { useEffect, useState } from "react";
import {
  Table2,
  House,
  CalendarDays,
  ListChecks,
  ChartColumn,
  Settings,
  User,
} from "lucide-react";
export const pages = [
  "Mis tareas",
  "Semana familiar",
  "Resumen e historial",
  "Administración",
  "Mi cuenta",
  "Plan semanal",
];
const icons = [ListChecks, CalendarDays, ChartColumn, Settings, User, Table2];
const limaDate = new Intl.DateTimeFormat("es-GB", {
  timeZone: "America/Lima",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
function Today() {
  const [date, setDate] = useState(() => limaDate.format(new Date()));
  useEffect(() => {
    const update = () => setDate(limaDate.format(new Date()));
    const timer = setInterval(update, 30000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return <span className="today-date">Hoy · {date}</span>;
}
export default function Shell({ user, page, go, children }) {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Saltar al contenido
      </a>
      <header>
        <strong>
          <House aria-hidden="true" /> En Casa
        </strong>
        <Today />
        <button onClick={() => go(4)}>
          <User aria-hidden="true" />
          {user.name}
        </button>
      </header>
      <nav>
        {[0, 1, 5, 2, 3, 4].map((i) => {
          const name = pages[i];
          const Icon = icons[i];
          if (!user.admin && (i === 2 || i === 3)) return null;
          return (
            <button
              key={name}
              aria-current={page === i ? "page" : undefined}
              onClick={() => go(i)}
            >
              <Icon aria-hidden="true" />
              {
                [
                  "Tareas",
                  "Semana",
                  "Resumen",
                  "Administrar",
                  "Cuenta",
                  "Plan semanal",
                ][i]
              }
            </button>
          );
        })}
      </nav>
      <main id="main-content" tabIndex={-1}>
        <h1>{pages[page]}</h1>
        {children}
      </main>
    </>
  );
}
