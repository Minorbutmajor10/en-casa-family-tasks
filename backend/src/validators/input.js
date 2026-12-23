import { z } from "zod";
import { check } from "../middlewares/errors.js";
const id = z.number().int().positive();
const login = z.string().regex(/^[a-zA-Z0-9_.-]{2,40}$/);
const password = z.string().min(8).max(128);
const name = z.string().trim().min(1).max(60);
const schedule = z.object({
  slots: z
    .array(
      z.object({
        offset: z.number().int().min(0).max(5199),
        weekdays: z.array(id.max(7)).min(1).max(7),
        people: z.array(id),
        note: z.string().max(500).default(""),
      }),
    )
    .min(1)
    .optional(),
  frequency: z.enum(["daily", "weekly", "monthly"]),
  weekdays: z.array(id.max(7)).max(7),
  endMonth: z
    .string()
    .regex(/^20[0-9]{2}-(0[1-9]|1[0-2])$/)
    .optional(),
  monthDays: z.array(id.max(31)).min(1).max(31).optional(),
  rotation: z.array(z.array(id)).min(1).max(1200).optional(),
  monthDay: id.max(31).optional(),
  people: z.array(id).refine((a) => new Set(a).size === a.length),
  start: z.iso.date().refine((d) => d < "2100-01-01"),
  single: z.boolean().default(false),
  note: z.string().max(500).default(""),
});
export const schemas = {
  login: z.object({ login, password, remember: z.boolean() }),
  password: z.object({ password, old: password }),
  member: z.object({
    id: id.optional(),
    name,
    login,
    active: z.boolean(),
    password: password.optional(),
  }),
  schedule: schedule.extend({ task: id }),
  task: z.object({
    schedule: schedule.extend({ planIds: z.array(id).optional() }).optional(),
    id: id.optional(),
    title: z.string().trim().min(1).max(100),
    detail: z.string().trim().max(500),
    active: z.boolean(),
  }),
  planGroup: z.object({
    ids: z.array(id),
    people: z
      .array(id)
      .refine((values) => new Set(values).size === values.length),
    task: id,
    weekday: id.max(7),
    week: z.iso.date().refine((d) => d < "2100-01-01"),
    single: z.boolean(),
    remove: z.boolean(),
    note: z.string().max(500).optional(),
  }),
  plan: z.object({
    id: id.optional(),
    task: id,
    person: id.or(z.literal(0)),
    weekday: id.max(7),
    note: z.string().max(500),
    week: z.iso
      .date()
      .max(10)
      .refine((d) => d < "2100-01-01")
      .optional(),
    single: z.boolean().optional(),
    remove: z.boolean().optional(),
  }),
  assignment: z
    .object({
      id,
      status: z.enum(["CUMPLIDO", "PENDIENTE"]).optional(),
      person: id.optional(),
      confirmCompleted: z.literal(true).optional(),
    })
    .refine(
      (v) => !!v.status !== !!v.person && (!v.confirmCompleted || !!v.person),
    ),
  week: z.object({
    day: z.iso.date().refine((d) => d >= "2000-01-01" && d < "2100-01-01"),
  }),
};
export const validate = (key) => (req, res, next) => {
  const result = schemas[key].safeParse(
    req.method === "GET" ? req.query : req.body,
  );
  check(
    result.success,
    key === "login"
      ? "Comprueba el formato de usuario y contraseña."
      : "Revisa el campo " +
          (result.error?.issues[0]?.path.join(".") || "de entrada") +
          ".",
  );
  req.input = result.data;
  next();
};
