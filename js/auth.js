// Autenticación basada en data/usuarios.xlsx (sin base de datos SQL).
// Las contraseñas se guardan como PBKDF2-SHA256 (salt + hash), nunca en texto plano.

const RUTA_USUARIOS = "data/usuarios.xlsx";
const ITERACIONES = 100000;
const CLAVE_SESION = "inv_sesion";

// Permisos por rol. Ajustar aquí si cambian las reglas.
export const ROLES = {
  administrador: { nombre: "Administrador", permisos: ["ver", "agregar", "editar", "eliminar", "usuarios"] },
  creador:       { nombre: "Creador",       permisos: ["ver", "agregar", "editar"] },
  editor:        { nombre: "Editor",        permisos: ["ver", "editar"] },
  lector:        { nombre: "Lector",        permisos: ["ver"] },
  ingresador:    { nombre: "Ingresador",    permisos: ["ver", "agregar"] },
  invitado:      { nombre: "Invitado",      permisos: ["ver", "agregar", "editar"] },
};

export const PERMISOS = {
  ver: "Ver mis cosas",
  agregar: "Registrar cosas",
  editar: "Modificar registros",
  eliminar: "Eliminar registros",
  usuarios: "Gestionar usuarios",
};

async function cargarUsuarios() {
  const resp = await fetch(RUTA_USUARIOS, { cache: "no-store" });
  if (!resp.ok) throw new Error("No se pudo leer el archivo de usuarios.");
  const libro = XLSX.read(await resp.arrayBuffer(), { type: "array" });
  const hoja = libro.Sheets["usuarios"] || libro.Sheets[libro.SheetNames[0]];
  return XLSX.utils.sheet_to_json(hoja, { defval: "" });
}

function hexABytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

async function pbkdf2Hex(password, saltHex) {
  const material = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: hexABytes(saltHex), iterations: ITERACIONES },
    material, 256
  );
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function iniciarSesion(usuario, password) {
  const lista = await cargarUsuarios();
  const u = lista.find(x => String(x.usuario).trim().toLowerCase() === usuario.trim().toLowerCase());
  // Mismo mensaje para usuario inexistente o clave incorrecta.
  const error = new Error("Usuario o contraseña incorrectos.");
  if (!u) throw error;
  if (String(u.activo).toUpperCase() !== "SI") throw new Error("Usuario desactivado. Contacta al administrador.");
  if (!ROLES[u.rol]) throw new Error("El usuario tiene un rol no válido.");
  const hash = await pbkdf2Hex(password, String(u.salt));
  if (hash !== String(u.hash)) throw error;
  const sesion = { usuario: u.usuario, nombre: u.nombre, rol: u.rol, inicio: Date.now() };
  sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  return sesion;
}

// Modo invitado: mismo funcionamiento que un usuario registrado, con su propio Excel.
// El id del invitado se recuerda en este navegador para que vuelva a ver sus cosas.
const CLAVE_INVITADO = "inv_invitado_id";
export function iniciarInvitado() {
  let id = null;
  try { id = localStorage.getItem(CLAVE_INVITADO); } catch { /* almacenamiento bloqueado */ }
  if (!id || !/^[a-z0-9]{12}$/.test(id)) {
    id = [...crypto.getRandomValues(new Uint8Array(12))].map(b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
    try { localStorage.setItem(CLAVE_INVITADO, id); } catch { /* sin persistencia */ }
  }
  const sesion = { usuario: "invitado", nombre: "Invitado", rol: "invitado", invitadoId: id, inicio: Date.now() };
  sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  return sesion;
}

// Ruta del Excel propio de la sesión dentro del bucket.
export function archivoDeSesion(s = sesionActual()) {
  if (!s) return null;
  if (s.rol === "invitado") return `invitados/${s.invitadoId}.xlsx`;
  return `cosas/${String(s.usuario).toLowerCase().replace(/[^a-z0-9_-]/g, "_")}.xlsx`;
}

export function sesionActual() {
  try { return JSON.parse(sessionStorage.getItem(CLAVE_SESION)); } catch { return null; }
}

export function cerrarSesion() {
  sessionStorage.removeItem(CLAVE_SESION);
  location.href = "index.html";
}

export function puede(permiso, sesion = sesionActual()) {
  return !!sesion && ROLES[sesion.rol]?.permisos.includes(permiso);
}

// Para páginas protegidas: redirige al login si no hay sesión.
export function exigirSesion() {
  const s = sesionActual();
  if (!s) location.replace("login.html");
  return s;
}
