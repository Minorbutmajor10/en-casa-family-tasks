import { readFileSync } from "node:fs";
import { z } from "zod";

const text = z.string().max(500);
const seed = z.object({
  people: z.array(z.string().min(2).max(60)).min(1),
  tasks: z.array(
    z.tuple([
      z.string().min(1).max(100),
      text,
      z.array(
        z.tuple([z.number().int().min(1).max(7), z.string().nullable(), text]),
      ),
    ]),
  ),
});

export function family(file = process.env.FAMILY_SEED_FILE) {
  if (!file)
    throw Error("Indica FAMILY_SEED_FILE con la ruta de tu archivo privado.");
  const result = seed.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!result.success)
    throw Error("El archivo privado no tiene el formato esperado.");
  return result.data;
}
