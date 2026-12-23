# Instalación, entornos y red doméstica

Ejecuta los comandos desde la raíz. En PowerShell utiliza `npm.cmd`. Cada instalación usa sus propias cuentas de MySQL y de En Casa.

## Provisionar MySQL

Un operador autorizado de MySQL crea el esquema y el usuario dedicado. Ejecuta este SQL en el cliente MySQL, reemplazando la contraseña de ejemplo por una aleatoria generada para esa cuenta. Conserva la contraseña en el gestor local o en el archivo privado de entorno.

```sql
CREATE DATABASE encasa CHARACTER SET utf8mb4;
CREATE USER 'encasa_app'@'127.0.0.1' IDENTIFIED BY 'REEMPLAZA_ESTA_CLAVE';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON encasa.* TO 'encasa_app'@'127.0.0.1';
```

Para otros entornos, usa bases y cuentas distintas. Con la configuración habitual de MySQL (`partial_revokes=OFF`), en el patrón de base de `GRANT` escapa cualquier guion bajo con una barra invertida para que se trate como literal. Por ejemplo, escribe ``ON `encasa\_demo`.*``. Si MySQL usa `partial_revokes=ON`, los nombres se interpretan literalmente. Comprueba el resultado con `SHOW GRANTS` para la cuenta dedicada. La cuenta de provisión se usa solamente en el cliente MySQL.

## Entorno

Copia `.env.example` a `.env` y reemplaza los campos vacíos. Para generar un secreto de sesión privado puedes ejecutar este comando en tu terminal. Copia el valor únicamente al archivo de entorno.

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

| Variable                         | Valor por omisión o requisito                                                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `APP_ENV`                        | `local`, `demo` o `test`. Los dos últimos requieren sufijo correspondiente en la base.                                             |
| `DB_HOST`, `DB_PORT`             | `127.0.0.1`, `3306`. Para el servidor doméstico conserva MySQL en loopback.                                                        |
| `DB_NAME`                        | `organizacion_familiar` si se omite. Usa el nombre que provisionaste.                                                              |
| `DB_USER`, `DB_PASSWORD`         | Cuenta dedicada y su contraseña. El arranque rechaza `root`.                                                                       |
| `SESSION_SECRET`, `SESSION_DAYS` | Secreto aleatorio propio, mínimo 32 caracteres. La opción recordada usa 90 días renovables por defecto.                            |
| `SESSION_COOKIE`                 | `familia`. Elige otro nombre para cada instalación de prueba en el mismo host.                                                     |
| `HTTPS`, `TRUST_PROXY`           | `false`. `HTTPS=true` activa la cookie Secure. Usa confianza de proxy únicamente con un proxy controlado y conectado por loopback. |
| `API_HOST`, `API_PORT`           | `127.0.0.1`, `3001`. Destino del proxy de Vite.                                                                                    |
| `WEB_HOST`, `WEB_PORT`           | `127.0.0.1`, `5173` con npm. El BAT conserva el acceso LAN cuando `WEB_HOST` está ausente.                                         |
| `HOME_HOST`, `HOME_PORT`         | `127.0.0.1`, `8080`. Usa `0.0.0.0` para habilitar el modo doméstico en la LAN.                                                     |
| `EN_CASA_ENV_FILE`               | Ruta del archivo de entorno alternativo. Si no se indica, se carga `.env`.                                                         |
| `FAMILY_SEED_FILE`               | Ruta a JSON privado, únicamente para la carga familiar opcional.                                                                   |

Mantener el mismo secreto, nombre de cookie y base conserva las sesiones recordadas durante un reinicio. La cookie queda ligada al host. Entrar con localhost y entrar con la IP genera sesiones distintas. Borra el archivo de entrega de claves iniciales cuando ya las hayas cambiado o guardado de forma segura.

`npm.cmd run bootstrap` comprueba la cuenta dedicada. `npm.cmd run setup` aplica las migraciones que faltan a una base provisionada. `npm.cmd run admin:init -- usuario "Nombre visible"` crea la primera cuenta en una base sin usuarios. Para recuperar el acceso del administrador, usa `npm.cmd run recover -- usuario` y consulta el archivo privado indicado. El restablecimiento invalida las sesiones de esa cuenta.

## Entornos de demostración y pruebas

Prepara `.env.demo` y `.env.test` con cuentas y bases separadas, como `encasa_demo` y `encasa_test`. Configura `APP_ENV=demo` y `APP_ENV=test` respectivamente. Usa secretos, cookies y puertos web distintos. En una terminal de PowerShell:

```powershell
$env:EN_CASA_ENV_FILE = '.env.demo'
npm.cmd run setup
npm.cmd run demo
npm.cmd run build
$env:DEMO_ACCOUNTS_FILE = '<archivo generado por la semilla>'
npx.cmd playwright install chromium
npm.cmd run test:browser
```

Para usar Chrome instalado, asigna `$env:CHROME_CHANNEL = 'chrome'` antes de ejecutar la prueba. Usa `-- --screenshots` con el script de navegador para generar imágenes de demostración. El script inicia el modo compilado con el `HOME_PORT` de demo, reinicia su proceso y prueba la expiración de sus sesiones.

```powershell
$env:EN_CASA_ENV_FILE = '.env.test'
npm.cmd run setup
npm.cmd test
Remove-Item Env:EN_CASA_ENV_FILE
```

Con un entorno seleccionado que carezca de `APP_ENV=test`, la prueba de integración rechaza la configuración. Las credenciales de demo se generan cada vez que se carga una base nueva. La carga es explícita, comprueba que la base esté vacía y registra el modo. Repetir la misma carga reconoce el marcador y conserva los datos.

### Importador opcional

La importación privada usa `FAMILY_SEED_FILE` y `npm.cmd run seed -- --family` en una base vacía. El JSON incluye `people` y `tasks`. Cada tarea contiene `[título, detalle, turnos]` y cada turno `[día ISO de 1 a 7, nombre o null, nota]`. El extractor de Excel opcional lee la primera hoja por coordenadas. Revisa el mapeo de cada libro antes de convertirlo. La instalación limpia y la demo funcionan prescindiendo del importador.

Vite mantiene un proceso de desarrollo por carpeta de trabajo. Para usar una demo mientras sigue activo el desarrollo, utiliza el modo compilado con su propio puerto. Para cambiar el host o los puertos de los BAT, detén En Casa antes de reiniciar con la nueva configuración.

## Red doméstica

Para desarrollo abre Express y Vite. Para uso habitual, compila y ejecuta `npm.cmd run home`. Conecta ambos dispositivos a la misma red y usa la IPv4 actual del equipo servidor desde el celular. Si el acceso falla, revisa primero que el servidor escuche en la LAN y que el punto de acceso permita comunicación entre clientes. `Get-NetConnectionProfile` muestra el perfil activo. En otra computadora de la red prueba `Test-NetConnection IP_LOCAL -Port 8080`. Esta verificación remota permite distinguir la escucha en el servidor del acceso efectivamente permitido.

Si necesitas aceptar el puerto web de forma deliberada, el siguiente ejemplo para un equipo propio restringe una regla a la subred local en un perfil privado. Usa el puerto que elegiste y mantén el firewall activo.

```powershell
New-NetFirewallRule -DisplayName "En Casa web" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8080 -Profile Private -RemoteAddress LocalSubnet
```

Los celulares solo necesitan conectar al puerto web. Comprueba por separado que MySQL clásico y MySQL X escuchen únicamente en loopback o que el equipo tenga reglas que impidan alcanzarlos desde la LAN. En un servicio MySQL compartido, identifica los clientes antes de cambiar su configuración o reiniciarlo.

Para HTTPS futuro sería necesario terminar TLS en un servidor o proxy controlado y validar cabeceras reenviadas, origen, cookies, orígenes permitidos, limitación de intentos y política de respaldos. En desarrollo con Vite, el proxy sobrescribe la dirección reenviada con la conexión del cliente. Con `TRUST_PROXY=false`, el límite de login de Express ve el proxy local como una única dirección.
