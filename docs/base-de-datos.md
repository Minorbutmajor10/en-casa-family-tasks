# Modelo de datos

```mermaid
erDiagram
    USERS |o--o{ PLANS : "responsable opcional"
    TASKS ||--o{ PLANS : programa
    PLANS ||--o{ ASSIGNMENTS : materializa
    USERS |o--o{ ASSIGNMENTS : "responsable opcional"
    ASSIGNMENTS ||--o{ CHANGES : registra
    USERS ||--o{ CHANGES : ejecuta
```

Las referencias de responsable en `plans` y `assignments` admiten NULL para «Sin asignar». `changes` guarda el estado y responsable de antes y después, el actor y el instante UTC. `sessions` guarda sesiones del middleware y su expiración. `family_migrations` y `seeds` registran preparación y carga inicial.

## Fechas y recurrencia

Una tarea describe la actividad. Un plan define cuándo y quién suele hacerla. Una asignación conserva un día, responsable y estado. El backend interpreta hoy en America/Lima. Las fechas de calendario usan `DATE` y los eventos usan UTC. Abrir una semana ejecuta `generate` para sus siete fechas. El índice único `(plan, day)` permite materializar de nuevo la semana sin duplicar un plan en la misma fecha. Los índices por fecha y persona ayudan en calendario e historial.

- Semanal. `cycle_anchor` y `cycle_weeks` representan el inicio y la duración de un bucle. El resto al dividir las semanas desde el ancla determina si toca esa fase.
- Mensual antiguo. `month_day` indica el día del mes. Si falta ese día, se usa el último.
- Mensual con rotación. `month_mask` representa los días, uno por bit. `month_anchor` y `cycle_months` determinan la fase mensual. Los días inexistentes coinciden en el último día y la consulta genera una fila por plan y fecha.

Los períodos de vigencia preservan las semanas anteriores al editar. Una programación con períodos, frecuencias o notas incompatibles con el editor agrupado requiere intervención por turnos. Una corrección de una asignación cumplida protege la autoría original conservando un evento con responsable, estado y actor.

## Evolución del esquema

Las migraciones 001 a 004 se aplican en orden. El registro evita repetir DDL y un bloqueo de MySQL serializa la ejecución del migrador. El DDL de MySQL puede confirmar cambios independientemente de la transacción. Haz un respaldo antes de migrar una instalación que tenga datos. La tabla de sesiones conserva el esquema de `express-mysql-session` y se crea al arrancar si aún falta.

Los formatos mensual anterior y moderno conviven. `month_day` sigue siendo necesario para leer planes anteriores y reconocer los modernos. Un plan con `end_date < start` representa un intervalo sin ocurrencias, por ejemplo si se canceló un turno futuro antes de que comenzara. Se conserva para que una limpieza de almacenamiento sea una decisión separada y verificable.
