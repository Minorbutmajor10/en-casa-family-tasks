export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}
export async function api(path, body) {
  let response;
  try {
    response = await fetch("/api/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", "X-Family": "1" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "Sin conexión con En Casa. Comprueba que el servidor esté encendido.",
    );
  }
  if (response.status === 401 && path !== "login" && path !== "me")
    window.dispatchEvent(new Event("expired"));
  let result;
  try {
    if (!response.headers.get("Content-Type")?.includes("application/json"))
      throw Error();
    result = await response.json();
    if (!result || typeof result !== "object" || Array.isArray(result))
      throw Error();
  } catch {
    throw new ApiError(
      "El servidor devolvió una respuesta inesperada. Vuelve a intentar.",
      response.status,
    );
  }
  if (!response.ok)
    throw new ApiError(
      result.error || "No se pudo completar la solicitud.",
      response.status,
    );
  return result;
}
export function format(day) {
  return new Date(day + "T12:00:00Z").toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Lima",
  });
}
export const days = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];
