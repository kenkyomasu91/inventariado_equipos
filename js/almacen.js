// Lectura y escritura de equipos.xlsx en Supabase Storage.
// Hojas del libro:
//   equipos      → una fila por equipo
//   componentes  → una fila por componente (columna equipo_id para relacionar)
import { SUPABASE_URL, SUPABASE_ANON_KEY, BUCKET, ARCHIVO_EQUIPOS } from "./config.js";

const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const COLUMNAS_EQUIPOS = [
  "id", "fecha_registro", "registrado_por",
  "tipo", "marca", "modelo", "serial", "codigo", "estado",
  "cliente", "region", "comuna", "direccion", "ubicacion", "latitud", "longitud",
  "observacion", "fotos",
];
export const COLUMNAS_COMPONENTES = ["equipo_id", "nombre", "serial", "cantidad"];

const cabeceras = () => ({
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
});
const urlObjeto = () => `${SUPABASE_URL}/storage/v1/object/${BUCKET}/${ARCHIVO_EQUIPOS}`;

// Devuelve { equipos: [...], componentes: [...] }. Si el archivo aún no existe, listas vacías.
export async function leerInventario() {
  const resp = await fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/${BUCKET}/${ARCHIVO_EQUIPOS}`, {
    headers: cabeceras(), cache: "no-store",
  });
  if (resp.status === 400 || resp.status === 404) return { equipos: [], componentes: [] };
  if (!resp.ok) throw new Error(`No se pudo leer el Excel (${resp.status}).`);
  const libro = XLSX.read(await resp.arrayBuffer(), { type: "array" });
  const hoja = (n) => libro.Sheets[n] ? XLSX.utils.sheet_to_json(libro.Sheets[n], { defval: "" }) : [];
  return { equipos: hoja("equipos"), componentes: hoja("componentes") };
}

async function subirInventario({ equipos, componentes }) {
  const libro = XLSX.utils.book_new();
  const hEq = XLSX.utils.json_to_sheet(equipos, { header: COLUMNAS_EQUIPOS });
  const hCo = XLSX.utils.json_to_sheet(componentes, { header: COLUMNAS_COMPONENTES });
  hEq["!cols"] = COLUMNAS_EQUIPOS.map(c => ({ wch: c === "observacion" ? 40 : 16 }));
  hCo["!cols"] = COLUMNAS_COMPONENTES.map(() => ({ wch: 18 }));
  XLSX.utils.book_append_sheet(libro, hEq, "equipos");
  XLSX.utils.book_append_sheet(libro, hCo, "componentes");
  const datos = XLSX.write(libro, { bookType: "xlsx", type: "array" });

  const resp = await fetch(urlObjeto(), {
    method: "POST",
    headers: { ...cabeceras(), "Content-Type": MIME_XLSX, "x-upsert": "true", "cache-control": "no-cache" },
    body: new Blob([datos], { type: MIME_XLSX }),
  });
  if (!resp.ok) throw new Error(`No se pudo guardar el Excel (${resp.status}).`);
}

function nuevoId() {
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  return `EQ-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

// Agrega un equipo (y sus componentes) al Excel. Devuelve el id asignado.
export async function guardarEquipo(registro) {
  const inv = await leerInventario();
  const serial = String(registro.serial).trim().toLowerCase();
  if (inv.equipos.some(e => String(e.serial).trim().toLowerCase() === serial)) {
    throw new Error(`Ya existe un equipo con el N° de serie "${registro.serial}".`);
  }
  const id = nuevoId();
  const { componentes = [], ...equipo } = registro;
  inv.equipos.push({ ...equipo, id, fecha_registro: new Date().toLocaleString("es-CL") });
  componentes.forEach(c => inv.componentes.push({ equipo_id: id, ...c }));
  await subirInventario(inv);
  return id;
}
