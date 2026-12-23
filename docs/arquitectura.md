# Arquitectura de En Casa

## Del navegador a MySQL

En desarrollo Vite sirve React y reenvía `/api` por loopback. En modo doméstico Express sirve archivos compilados y API en un solo puerto. El cliente usa una URL relativa para conservar el origen, también cuando un celular accede a través de la IP privada.

1. **Ruta.** Define el método y la ruta, con orden explícito de autenticación, autorización y validación.
2. **Middleware y Zod.** Comprueban sesión, rol, cabecera de la API y forma del JSON. El cliente puede omitir su interfaz, por eso las decisiones de permisos se repiten en el servidor.
3. **Controlador.** Adapta HTTP a una llamada de servicio. Los controladores de autenticación regeneran y destruyen sesiones. `respond` pasa entrada y usuario a los servicios.
4. **Servicio.** Decide, por ejemplo, qué hacer al corregir una tarea, qué planes pueden proyectarse en el editor y qué responsable está activo.
5. **Modelo.** Ejecuta consultas parametrizadas, materializa fechas y escribe asignaciones y eventos dentro de la transacción del servicio.

`services/tasks-admin.js` gestiona el catálogo y la coherencia de sus asignaciones. `services/members-admin.js` administra el ciclo de vida de las cuentas. `services/admin.js` conserva los contratos de programación y el flujo individual compatible con `POST /plan`.

## Autenticación y sesiones

`password.js` deriva el hash con scrypt y sal aleatoria. `POST /login` regenera la sesión y guarda el identificador y versión de la cuenta. MySQL conserva esa sesión en el almacén del middleware. El navegador recibe una cookie HTTP-only firmada. `requireUser` vuelve a consultar que la versión y la cuenta sigan vigentes. Cambiar contraseña incrementa la versión de usuario y la sesión anterior queda invalidada. El cierre elimina la sesión almacenada.

## React

`main.jsx` monta la aplicación. `App.jsx` mantiene sesión, pantalla, fecha y datos de la semana. `Shell.jsx` ofrece navegación. Los módulos auth, tasks, members y reports conservan sus pantallas y lógica específica. `lib/api.js` distingue error de transporte, respuesta inesperada y sesión vencida. `Form.jsx` controla el envío y el mensaje de error. `shared/schedule-shape.js` aplica a interfaz y API las mismas condiciones para representar una programación existente.

## Decisiones y límites

- **Materialización al consultar.** La regla recurrente es compacta. Las filas fechadas se generan aunque el equipo haya estado apagado. El costo es que `GET /week` escribe asignaciones faltantes y necesita acceso transaccional.
- **Bloqueo ordenado.** `db.transaction` serializa escrituras a nivel de la familia. Simplifica evitar cambios incompatibles en una instalación pequeña. Antes de bloquear filas más específicas conviene medir y probar carreras.
- **Historial separado.** `changes` permite explicar una corrección sin sobrescribir el evento original. La asignación mantiene el estado que se usa para el resumen actual.
- **API enfocada en casos de uso.** Se conservan rutas de comando mientras hay compatibilidad y pruebas. Una API de recursos con PATCH sería viable si aparecen otros clientes.
