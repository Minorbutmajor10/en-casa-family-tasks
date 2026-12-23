export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
export function errors(error, req, res, next) {
  if (error.code === "ER_DUP_ENTRY")
    return res
      .status(409)
      .json({ error: "Ya existe ese usuario, tarea o turno." });
  if (!error.status) console.error(error.code || error.message);
  if (error.type === "entity.parse.failed")
    return res.status(400).json({ error: "JSON inválido." });
  if (error.type === "entity.too.large")
    return res
      .status(413)
      .json({ error: "La solicitud supera el tamaño permitido." });
  res.status(error.status || 500).json({
    error:
      error.status && error.status < 500
        ? error.message
        : "No se pudo guardar o consultar. Vuelve a intentar.",
  });
}
