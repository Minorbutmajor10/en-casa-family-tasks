# En Casa

En Casa es una aplicación web **Full Stack** desarrollada con **React, Node.js, Express y MySQL**. Nació para repartir el trabajo doméstico y que cada integrante pueda consultar sus tareas y registrar lo que ya hizo.

## Qué puedes hacer

- Consultar tus tareas, el calendario familiar y la cuadrícula de la semana.
- Crear tareas y asignar uno o varios responsables por fecha.
- Programar turnos diarios, semanales y mensuales, con rotaciones y vigencias.
- Marcar, deshacer y reasignar tareas. La corrección de una tarea cumplida deja un registro de auditoría.
- Gestionar cuentas y consultar el resumen semanal desde Administración.

## Capturas

![Plan semanal con datos ficticios](docs/screenshots/plan-semanal.png)

[Inicio de sesión](docs/screenshots/inicio.png) · [Mis tareas](docs/screenshots/mis-tareas.png) · [Administración](docs/screenshots/administracion.png) · [Vista móvil](docs/screenshots/movil.png)

## Tecnologías

| Responsabilidad          | Tecnología                              | Uso                                                               |
| ------------------------ | --------------------------------------- | ----------------------------------------------------------------- |
| Interfaz                 | React                                   | Pantallas y componentes organizados por funcionalidad             |
| Desarrollo y compilación | Vite                                    | Servidor de desarrollo, recarga rápida y compilación del frontend |
| Backend                  | Node.js y Express                       | API JSON, reglas de negocio y autorización                        |
| Validación               | Zod                                     | Comprobación de las entradas de la API                            |
| Persistencia             | MySQL y mysql2                          | Consultas, transacciones, asignaciones e historial                |
| Sesiones                 | express-session y express-mysql-session | Gestión de sesiones y almacenamiento en MySQL                     |
| Pruebas automatizadas    | node:test                               | Pruebas unitarias y de integración con MySQL                      |
| Pruebas de navegador     | Playwright                              | Verificación de flujos en el navegador                            |

## Arquitectura

```mermaid
flowchart LR
  A["Navegador · React"] -->|"/api"| B["Express · API"]
  B --> C["Rutas, permisos y validación"]
  C --> D["Controladores"]
  D --> E["Servicios"]
  E --> F["Modelos · mysql2"]
  F --> G[("MySQL local")]
  B -. "sesiones" .-> G
```

En desarrollo Vite sirve React y reenvía `/api` a Express. En el modo doméstico compilado Express sirve ambos desde el mismo origen. La interfaz usa un cliente HTTP compartido. El backend valida permisos en cada operación protegida y deja en los servicios las reglas de planificación y cumplimiento. Consulta el recorrido de una petición en [Arquitectura](docs/arquitectura.md).

```text
backend/src/       Configuración, rutas, permisos, servicios y modelos
backend/database/  Migraciones, alta inicial y semillas
backend/tests/     Integración con MySQL y pruebas de navegador
frontend/src/      React, funcionalidades, componentes y estilos
shared/            Reglas compartidas de programación
docs/              Instalación, arquitectura, modelo de datos, API y capturas
```

El modelo distingue **tareas**, **planes recurrentes** y **asignaciones fechadas**. Así el estado de una semana se conserva cuando cambian los planes de la siguiente. Las asignaciones tienen una clave única por plan y fecha. Una transacción registra el cambio y actualiza el estado. Consulta el diagrama entidad-relación en [Base de datos](docs/base-de-datos.md).

Las cuentas de administrador gestionan usuarios y planes. Un integrante puede cambiar solo el estado de sus propias asignaciones. Las contraseñas usan scrypt con sal aleatoria. Las sesiones se guardan en MySQL y pueden sobrevivir al reinicio de Express si la cookie sigue vigente y la configuración permanece estable. Los contratos se describen en [API](docs/api.md).

## Instalación

Necesitas Node.js 22.12 o posterior, npm y MySQL 8. En PowerShell, desde la raíz:

```powershell
npm.cmd ci
Copy-Item .env.example .env
```

Provisiona la base vacía y su usuario dedicado, completa `.env` y genera un secreto de sesión según la [guía de instalación](docs/instalacion.md). Después ejecuta:

```powershell
npm.cmd run bootstrap
npm.cmd run setup
npm.cmd run admin:init -- admin-local "Administrador"
```

La última orden genera una contraseña y la guarda en un archivo local ignorado por Git. Entra con esa cuenta y crea las cuentas de tu familia desde Administración.

**Demostración.** Crea una base independiente con sufijo `_demo`, configura `APP_ENV=demo`, selecciona su archivo de entorno, aplica migraciones y ejecuta `npm.cmd run demo`. La semilla genera cuentas ficticias y datos de tareas, rotaciones, estados e historial. Consulta [cómo cambiar de entorno](docs/instalacion.md#entornos-de-demostración-y-pruebas).

### Desarrollo

En dos terminales con el mismo entorno seleccionado:

```powershell
npm.cmd start
npm.cmd run web
```

Abre [localhost en el puerto 5173](http://localhost:5173). Vite recarga cambios de React. Reinicia Express al modificar el backend. En Windows, `Iniciar_aplicacion.bat` y `Apagar_aplicacion.bat` gestionan los procesos que ellos mismos inician. Si arrancaste a mano, usa Ctrl+C en cada terminal.

### Uso como servidor doméstico

1. Completa la instalación y crea la primera cuenta. Para el modo compilado, configura `HOME_HOST=0.0.0.0` y `HOME_PORT=8080`. Ejecuta `npm.cmd run build` y `npm.cmd run home`. Para seguir programando con Vite, puedes usar `WEB_HOST=0.0.0.0` y abrir su puerto en la red doméstica.
2. En el servidor ejecuta `ipconfig` y busca la IPv4 del adaptador conectado a tu Wi-Fi. En el celular, en la misma red doméstica, abre `http://IP_LOCAL:8080` para el modo compilado o `http://IP_LOCAL:5173` con Vite.
3. Usa una red de confianza sin aislamiento entre los dispositivos. Si el firewall impide el acceso, revisa el perfil de red y limita la entrada a TCP, al puerto web elegido, al perfil privado y a la subred local. Consulta la [guía de red](docs/instalacion.md#red-doméstica).
4. Mantén la computadora, el servidor web y MySQL encendidos. La suspensión corta el acceso.

HTTP local transmite datos sin cifrar. Mantén MySQL accesible por loopback y utiliza una contraseña propia para cada instalación. En Casa se ejecuta en la red doméstica y actualmente carece de despliegue público. Un despliegue web requeriría HTTPS, cookies seguras, configuración del proxy y revisión de seguridad.

## Pruebas

`npm.cmd test` ejecuta las pruebas unitarias. Para la integración debes seleccionar un entorno aislado `APP_ENV=test` con una base `_test` migrada. `npm.cmd run build` comprueba la compilación. La prueba de navegador usa exclusivamente un entorno demo y verifica la sesión después de reiniciar Express. La [guía de instalación](docs/instalacion.md#entornos-de-demostración-y-pruebas) incluye los comandos completos.

## Proceso de desarrollo

En Casa se desarrolló de forma iterativa con asistencia de Codex. Los requisitos se definieron mediante prompts y se ajustaron en cada etapa. `find-skills` apoyó la selección de guías, y `web-design-guidelines` y `mobile-native` orientaron la revisión de accesibilidad y de la experiencia en celulares.

El proceso incluyó revisión de arquitectura y código, auditoría técnica y de seguridad, pruebas y documentación. Las decisiones importantes sobre el alcance, los datos familiares y la publicación quedaron bajo supervisión humana.

## Próximos pasos

Días de indisponibilidad, auditoría de acciones administrativas y exportación semanal a CSV.

**Autor** · Emanuel Vilchez
