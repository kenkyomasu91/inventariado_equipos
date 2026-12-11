// Lectura y escritura del Excel de cada usuario en Supabase Storage.
//   Usuario registrado → inventario/cosas/<usuario>.xlsx
//   Invitado           → inventario/invitados/<id>.xlsx
// Hojas del libro:
//   cosas  → una fila por cosa registrada
//   partes → accesorios o partes con serial (columna cosa_id para relacionar)
import { SUPABASE_URL, SUPABASE_ANON_KEY, BUCKET } from "./config.js";
import { archivoDeSesion } from "./auth.js";

const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const COLUMNAS_COSAS = [
  "id", "fecha_registro", "registrado_por",
  "nombre", "categoria", "marca", "modelo", "serial", "estado",
  "prestado_a", "contacto", "fecha_entrega", "fecha_devolucion",
  "lugar", "region", "comuna", "direccion", "latitud", "longitud",
  "observacion", "fotos",
];
export const COLUMNAS_PARTES = ["cosa_id", "nombre", "serial", "cantidad"];

const cabeceras = () => ({
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
});

function rutaArchivo() {
  const ruta = archivoDeSesion();
  if (!ruta) throw new Error("No hay sesión activa.");
  return ruta;
}

// Devuelve { cosas: [...], partes: [...] }. Si el archivo aún no existe, listas vacías.
export async function leerInventario() {
  const resp = await fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/${BUCKET}/${rutaArchivo()}`, {
    headers: cabeceras(), cache: "no-store",
  });
  if (resp.status === 400 || resp.status === 404) return { cosas: [], partes: [] };
  if (!resp.ok) throw new Error(`No se pudo leer tu Excel (${resp.status}).`);
  const libro = XLSX.read(await resp.arrayBuffer(), { type: "array" });
  const hoja = (n) => libro.Sheets[n] ? XLSX.utils.sheet_to_json(libro.Sheets[n], { defval: "" }) : [];
  return { cosas: hoja("cosas"), partes: hoja("partes") };
}

async function subirInventario({ cosas, partes }) {
  const libro = XLSX.utils.book_new();
  const hCosas = XLSX.utils.json_to_sheet(cosas, { header: COLUMNAS_COSAS });
  const hPartes = XLSX.utils.json_to_sheet(partes, { header: COLUMNAS_PARTES });
  hCosas["!cols"] = COLUMNAS_COSAS.map(c => ({ wch: c === "observacion" ? 40 : 16 }));
  hPartes["!cols"] = COLUMNAS_PARTES.map(() => ({ wch: 18 }));
  XLSX.utils.book_append_sheet(libro, hCosas, "cosas");
  XLSX.utils.book_append_sheet(libro, hPartes, "partes");
  const datos = XLSX.write(libro, { bookType: "xlsx", type: "array" });

  const resp = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${rutaArchivo()}`, {
    method: "POST",
    headers: { ...cabeceras(), "Content-Type": MIME_XLSX, "x-upsert": "true", "cache-control": "no-cache" },
    body: new Blob([datos], { type: MIME_XLSX }),
  });
  if (!resp.ok) throw new Error(`No se pudo guardar tu Excel (${resp.status}).`);
}

function nuevoId() {
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  const rnd = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `C-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${rnd}`;
}

// Agrega una cosa (y sus partes) al Excel del usuario. Devuelve el id asignado.
export async function guardarCosa(registro) {
  const inv = await leerInventario();
  const serial = String(registro.serial || "").trim().toLowerCase();
  if (serial && inv.cosas.some(c => String(c.serial).trim().toLowerCase() === serial)) {
    throw new Error(`Ya tienes registrada una cosa con el N° de serie "${registro.serial}".`);
  }
  const id = nuevoId();
  const { partes = [], ...cosa } = registro;
  inv.cosas.push({ ...cosa, id, fecha_registro: new Date().toLocaleString("es-CL") });
  partes.forEach(p => inv.partes.push({ cosa_id: id, ...p }));
  await subirInventario(inv);
  return id;
}
