import React from "react";
import { Field } from "../../components/ui/Form";
import EditSchedule from "./EditSchedule";
import { Schedule } from "./Schedule";
export function TaskFields({ item, members, current }) {
  return (
    <>
      <Field
        label="Título"
        name="title"
        maxLength={100}
        defaultValue={item.title}
      />
      <Field
        label="Instrucciones"
        name="detail"
        maxLength={500}
        required={false}
        defaultValue={item.detail}
      />
      {item.id ? (
        <EditSchedule plans={item.plans} members={members} today={current} />
      ) : (
        <Schedule members={members} start={current} optional />
      )}
      <p>
        Al desactivar se cierran los turnos. Al reactivar crea turnos nuevos.
      </p>
    </>
  );
}
export function MemberFields({ item, user }) {
  return (
    <>
      <Field
        name="name"
        label="Nombre"
        maxLength={60}
        defaultValue={item.name}
      />
      <Field
        name="login"
        label="Usuario (letras sin tilde, números, punto, guion o guion bajo)"
        pattern={"[a-zA-Z0-9_.\\-]{2,40}"}
        defaultValue={item.login}
      />
      {item.id !== user.id && (
        <Field
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          required={!item.id}
          label={
            item.id
              ? "Restablecer contraseña (opcional, mínimo 8)"
              : "Contraseña (mínimo 8)"
          }
        />
      )}
    </>
  );
}
