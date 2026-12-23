import React, { useState } from "react";
export function Form({ children, submit, label = "Guardar" }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const fields = new FormData(event.currentTarget);
      await submit(Object.fromEntries(fields), fields);
    } catch (e) {
      setError(e.message + " Vuelve a intentar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={send}>
      {children}
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>
        {busy ? "Guardando…" : label}
      </button>
    </form>
  );
}
export function Field({ label, ...props }) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  );
}
export function Select({ label, options, ...props }) {
  return (
    <label>
      {label}
      <select required {...props}>
        {options.map(([value, title]) => (
          <option key={value} value={value}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );
}
