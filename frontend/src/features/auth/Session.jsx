import React, { useState } from "react";
import { Field, Form } from "../../components/ui/Form";
import { api } from "../../lib/api";
import { House, Eye, EyeOff } from "lucide-react";
export function Login({ refresh }) {
  const [show, toggle] = useState(false);
  return (
    <main className="login">
      <section>
        <House size={42} />
        <h1>Bienvenido a casa</h1>
        <p>Entra para ver tus tareas de hoy.</p>
        <Form
          label="Iniciar sesión"
          submit={async (v) => {
            await api("login", { ...v, remember: !!v.remember });
            await refresh();
          }}
        >
          <Field
            label="Usuario"
            name="login"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck="false"
          />
          <div className="password">
            <Field
              label="Contraseña"
              name="password"
              autoComplete="current-password"
              type={show ? "text" : "password"}
            />
            <button
              aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
              type="button"
              onClick={() => toggle(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </div>
          <label className="check">
            <input name="remember" type="checkbox" defaultChecked />
            Mantener sesión iniciada
          </label>
        </Form>
      </section>
    </main>
  );
}
export function Account({ logout }) {
  return (
    <section>
      <Form
        label="Cambiar contraseña y salir"
        submit={async (v) => {
          await api("password", v);
          await logout();
        }}
      >
        <Field
          type="password"
          name="old"
          autoComplete="current-password"
          label="Contraseña actual"
        />
        <Field
          type="password"
          minLength={8}
          maxLength={128}
          name="password"
          autoComplete="new-password"
          label="Nueva contraseña (mínimo 8 caracteres)"
        />
      </Form>
      <button onClick={logout}>Cerrar sesión</button>
    </section>
  );
}
