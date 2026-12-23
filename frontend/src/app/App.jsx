import React, { useState, useEffect } from "react";
import { Login, Account } from "../features/auth/Session";
import Shell from "../layouts/Shell";
import { api } from "../lib/api";
import WeeklyPlan from "../features/tasks/pages/WeeklyPlan";
import Tasks from "../features/tasks/Tasks";
import Admin from "../features/members/Admin";
import Reports from "../features/reports/Reports";
export default function App() {
  const [user, setUser] = useState();
  const [data, setData] = useState();
  const [day, setDay] = useState("");
  const [page, setPage] = useState(0);
  const [error, setError] = useState("");
  const [startupError, setStartupError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, reload] = useState(0);
  async function refresh() {
    const me = await api("me");
    if (!me.id || !me.today)
      throw Error("La respuesta de sesión está incompleta.");
    setDay(me.today);
    setPage(0);
    setUser(me);
  }
  async function checkSession() {
    setStartupError("");
    try {
      await refresh();
    } catch (error) {
      if (error.status === 401) setUser(null);
      else setStartupError(error.message);
    }
  }
  useEffect(() => {
    function clear() {
      setUser(null);
      setData(null);
      setNotice("");
    }
    window.addEventListener("expired", clear);
    checkSession();
    return () => window.removeEventListener("expired", clear);
  }, []);
  useEffect(() => {
    if (!user || !day || page === 5 || page === 4) return;
    let live = true;
    setError("");
    api("week?day=" + day)
      .then((result) => {
        if (live) {
          if (data && day === data.today && result.today !== day)
            setDay(result.today);
          setData({ ...result, day });
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [day, revision, user, page]);
  async function save(path, body) {
    setNotice("");
    await api(path, body);
    setNotice("Cambio guardado · " + new Date().toLocaleTimeString("es-PE"));
    reload((n) => n + 1);
  }
  if (user === undefined)
    return (
      <main aria-busy={!startupError}>
        {startupError ? (
          <>
            <p role="alert">{startupError}</p>
            <button onClick={checkSession}>Reintentar conexión</button>
          </>
        ) : (
          <p role="status">Cargando…</p>
        )}
      </main>
    );
  if (!user) return <Login refresh={refresh} />;
  return (
    <Shell
      user={user}
      page={page}
      go={(n) => {
        setPage(n);
        setError("");
        setNotice("");
        if (n === 0) setDay(data?.today || user.today);
        reload((r) => r + 1);
      }}
    >
      <div role="status">{notice}</div>
      {page === 5 ? (
        <WeeklyPlan key={revision} />
      ) : page === 4 ? (
        <Account
          logout={async () => {
            try {
              await api("logout", {});
              setUser(null);
              setNotice("");
              setData(null);
            } catch (e) {
              setError(e.message);
            }
          }}
        />
      ) : (
        <>
          {page !== 3 && (
            <div className="bar">
              <label>
                {page ? "Semana del día" : "Fecha"}
                <input
                  type="date"
                  min="2000-01-01"
                  max="2099-12-31"
                  value={day}
                  onChange={(e) => {
                    if (e.target.value) setDay(e.target.value);
                    setNotice("");
                  }}
                />
              </label>
              <button onClick={() => setDay(data?.today || user.today)}>
                Hoy
              </button>
              <button onClick={() => reload((n) => n + 1)}>Actualizar</button>
            </div>
          )}
          {data?.day === day
            ? [
                <Tasks key="mine" {...{ user, data, save }} mine />,
                <Tasks key="all" {...{ user, data, save }} />,
                <Reports data={data} />,
                <Admin {...{ data, save, user }} />,
              ][page]
            : !error && "Cargando…"}
        </>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => reload((n) => n + 1)}>Reintentar</button>
        </p>
      )}
    </Shell>
  );
}
