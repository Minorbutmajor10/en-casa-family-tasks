import { loadEnvFile } from "node:process";

const file = process.env.EN_CASA_ENV_FILE ?? ".env";
try {
  loadEnvFile(file);
} catch (error) {
  if (error.code !== "ENOENT" || process.env.EN_CASA_ENV_FILE) throw error;
}
const env = process.env;

function integer(key, defaultValue, max = 65535) {
  const value = Number(env[key] ?? defaultValue);
  if (!Number.isInteger(value) || value < 1 || value > max)
    throw Error("Valor inválido de " + key);
  return value;
}
function flag(key) {
  if (env[key] && !["true", "false"].includes(env[key]))
    throw Error("Valor inválido de " + key);
  return env[key] === "true";
}

export const appEnv = env.APP_ENV ?? "local";
if (!["local", "demo", "test"].includes(appEnv))
  throw Error("APP_ENV debe ser local, demo o test.");
export const database = env.DB_NAME ?? "organizacion_familiar";
if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(database))
  throw Error("DB_NAME inválido.");
if (appEnv !== "local" && !database.endsWith("_" + appEnv))
  throw Error("El nombre de la base debe terminar en _" + appEnv + ".");

export const dbConfig = {
  host: env.DB_HOST ?? "127.0.0.1",
  port: integer("DB_PORT", 3306),
  user: env.DB_USER,
  password: env.DB_PASSWORD,
};

export function requireDedicatedAccount() {
  if (
    !dbConfig.user ||
    dbConfig.user.toLowerCase() === "root" ||
    !dbConfig.password
  )
    throw Error(
      "Configura una cuenta MySQL dedicada y su contraseña en el entorno.",
    );
}

export const apiHost = env.API_HOST ?? "127.0.0.1";
export const apiPort = integer("API_PORT", 3001);
export const webHost = env.WEB_HOST ?? "127.0.0.1";
export const webPort = integer("WEB_PORT", 5173);
export const homeHost = env.HOME_HOST ?? "127.0.0.1";
export const homePort = integer("HOME_PORT", 8080);

export function sessionConfig() {
  const secret = env.SESSION_SECRET?.trim() ?? "";
  if (
    secret.length < 32 ||
    new Set(secret).size < 10 ||
    /^(.{1,16})\1+$/.test(secret) ||
    /^(replace|change.?me|cambiar|placeholder|example|your[_ -]|test[_ -]|secret)/i.test(
      secret,
    )
  )
    throw Error(
      "SESSION_SECRET requiere un valor aleatorio propio de al menos 32 caracteres.",
    );
  const name = env.SESSION_COOKIE ?? "familia";
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(name))
    throw Error("SESSION_COOKIE inválida.");
  return {
    secret,
    name,
    days: integer("SESSION_DAYS", 90, 365),
    secure: flag("HTTPS"),
    trustProxy: flag("TRUST_PROXY"),
  };
}
