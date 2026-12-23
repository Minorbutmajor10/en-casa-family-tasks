# API de En Casa

Las rutas comparten el prefijo `/api`. El cliente manda `X-Family: 1`. Para JSON usa `Content-Type: application/json`. Las peticiones autenticadas usan la cookie de sesión del mismo origen.

| Ruta                         | Acceso y comportamiento                                                                             |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| `POST /login`                | Usuario, contraseña y preferencia de sesión recordada. Aplica límite de intentos.                   |
| `GET /me`, `POST /logout`    | Ver usuario actual y destruir sesión.                                                               |
| `POST /password`             | Cambiar la contraseña propia tras validar la anterior.                                              |
| `GET /week?day=YYYY-MM-DD`   | Materializa y consulta la semana del calendario. El administrador recibe además planes y auditoría. |
| `POST /assignment`           | Cambiar el estado propio o corregir/reasignar como administrador.                                   |
| `POST /task`, `POST /member` | Alta y edición administrativa de catálogos y cuentas.                                               |
| `POST /schedule`             | Crear programación para una tarea existente.                                                        |
| `POST /planGroup`            | Editar un turno reconocido por sus identificadores. Detecta cambios concurrentes.                   |
| `POST /plan`                 | Contrato de compatibilidad de turnos individuales.                                                  |

Para completar una tarea envía `{"id":42,"status":"CUMPLIDO"}`. El backend comprueba fecha, propietario y rol. Para reasignar una pendiente el administrador envía `{"id":42,"person":7}`. Una cumplida requiere `{"id":42,"person":7,"confirmCompleted":true}`. La nueva persona recibe una pendiente. El evento conserva estado y responsable anteriores, responsable nuevo y administrador que corrigió.

Los errores JSON tienen un campo `error`. Los estados habituales son 400 para entrada inválida, 401 para sesión o credenciales, 403 para permisos o cabecera, 404 para recursos ausentes, 409 para conflictos y 429 para el límite de inicio de sesión.
