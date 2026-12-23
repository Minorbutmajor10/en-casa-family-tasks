import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";

export function temporaryPassword() {
  return randomBytes(24).toString("base64url");
}

export function saveCredentials(label, credentials) {
  const suffix = randomBytes(5).toString("hex");
  const file = label + "-" + suffix + ".local";
  writeFileSync(
    file,
    credentials
      .map(({ login, password }) => login + " " + password)
      .join("\n") + "\n",
    {
      flag: "wx",
      mode: 0o600,
    },
  );
  console.log("Credenciales generadas en el archivo privado " + file);
}
