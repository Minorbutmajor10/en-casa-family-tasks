import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export async function hash(password, salt = randomBytes(16).toString("hex")) {
  const key = await derive(password, salt, 64, { N: 32768, maxmem: 67108864 });
  return salt + ":" + key.toString("hex");
}
export async function matches(password, value) {
  const result = await hash(password, value.split(":")[0]);
  return timingSafeEqual(Buffer.from(result), Buffer.from(value));
}
