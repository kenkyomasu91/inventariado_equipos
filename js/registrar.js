import { exigirSesion, cerrarSesion, puede } from "./auth.js";
import { guardarCosa } from "./almacen.js";
import { REGIONES, elegirRegion, crearMapaOscuro, iconoNeon, buscarDireccion, direccionDePunto } from "./mapa.js";

const sesion = exigirSesion();
document.getElementById("salir").onclick = cerrarSesion;

const form = document.getElementById("form-cosa");
const mensaje = document.getElementById("mensaje");
const btnGuardar = document.getElementById("guardar");

if (sesion) {
  document.getElementById("quien").textContent = sesion.nombre;
  if (puede("agregar", sesion)) {
    form.hidden = false;
  } else {
    document.getElementById("sin-permiso").hidden = false;
    document.getElementById("aviso-demo").hidden = true;
  }
}

function avisar(texto, tipo = "info") {
  mensaje.className = `mensaje ${tipo}`;
  mensaje.textContent = texto;
}

// ---------- Estado y préstamo ----------
const selEstado = document.getElementById("estado");
const bloquePrestamo = document.getElementById("bloque-prestamo");
const inPrestadoA = document.getElementById("prestado_a");
const lblDevolucion = document.getElementById("lbl-devolucion");
const ESTADOS_CON_PERSONA = ["Prestado", "Regalado", "Vendido", "En reparación"];
const ESTADOS_CON_DEVOLUCION = ["Prestado", "En reparación"];

function hoyLocal() {
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function actualizarEstado() {
  const e = selEstado.value;
  const conPersona = ESTADOS_CON_PERSONA.includes(e);
  bloquePrestamo.hidden = !conPersona;
  inPrestadoA.required = conPersona;
  lblDevolucion.hidden = !ESTADOS_CON_DEVOLUCION.includes(e);
  if (conPersona && !form.fecha_entrega.value) form.fecha_entrega.value = hoyLocal();
}
selEstado.addEventListener("change", actualizarEstado);

// ---------- Regiones ----------
const selRegion = document.getElementById("region");
selRegion.innerHTML = '<option value="">—</option>' + REGIONES.map(r => `<option>${r}</option>`).join("");

// ---------- Partes ----------
const tbody = document.getElementById("partes");
function agregarParte() {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input name="parte_nombre" placeholder="Ej. Cargador" aria-label="Parte"></td>
    <td><input name="parte_serial" class="mono" aria-label="Serial de la parte"></td>
    <td><input name="parte_cant" type="number" min="1" value="1" class="cant" aria-label="Cantidad"></td>
    <td><button type="button" class="quitar" title="Quitar parte" aria-label="Quitar parte">✕</button></td>`;
  tr.querySelector(".quitar").onclick = () => tr.remove();
  tbody.appendChild(tr);
}
document.getElementById("agregar-parte").onclick = agregarParte;
agregarParte();

// ---------- Observación ----------
const obs = form.observacion;
const contador = document.getElementById("contador");
obs.addEventListener("input", () => (contador.textContent = obs.value.length));

// ---------- Fotos (solo vista previa) ----------
const inputFotos = document.getElementById("fotos");
const previas = document.getElementById("previas");
let urls = [];
function limpiarPrevias() {
  urls.forEach(URL.revokeObjectURL);
  urls = [];
  previas.innerHTML = "";
}
inputFotos.addEventListener("change", () => {
  limpiarPrevias();
  for (const f of inputFotos.files) {
    const url = URL.createObjectURL(f);
    urls.push(url);
    const fig = document.createElement("figure");
    fig.innerHTML = `<img src="${url}" alt=""><figcaption></figcaption>`;
    fig.querySelector("figcaption").textContent = f.name;
    previas.appendChild(fig);
  }
});

// ---------- Mapa ----------
const inLat = document.getElementById("latitud");
const inLng = document.getElementById("longitud");
const inDir = document.getElementById("direccion");
const inComuna = document.getElementById("comuna");
const mapa = crearMapaOscuro("mapa");
let marcador = null;
mapa?.on("click", (e) => marcar(e.latlng.lat, e.latlng.lng, true));

function marcar(lat, lng, completarDireccion) {
  inLat.value = lat.toFixed(6);
  inLng.value = lng.toFixed(6);
  if (!mapa) return;
  if (!marcador) {
    marcador = L.marker([lat, lng], { draggable: true, icon: iconoNeon() }).addTo(mapa);
    marcador.on("dragend", () => {
      const p = marcador.getLatLng();
      marcar(p.lat, p.lng, true);
    });
  } else {
    marcador.setLatLng([lat, lng]);
  }
  if (completarDireccion) completar(lat, lng);
}

function quitarPunto() {
  if (marcador) { marcador.remove(); marcador = null; }
  inLat.value = inLng.value = "";
}
document.getElementById("btn-quitar-punto").onclick = quitarPunto;

async function completar(lat, lng) {
  const d = await direccionDePunto(lat, lng);
  if (!d) return;
  if (d.direccion) inDir.value = d.direccion;
  if (d.comuna) inComuna.value = d.comuna;
  const r = elegirRegion(d.region);
  if (r) selRegion.value = r;
}

async function buscar() {
  const q = document.getElementById("buscar-dir").value.trim();
  if (!q) return;
  avisar("Buscando dirección…");
  try {
    const p = await buscarDireccion(q);
    if (!p) return avisar("No se encontró esa dirección. Prueba agregando la comuna.", "mal");
    mapa?.setView([p.lat, p.lng], 17);
    marcar(p.lat, p.lng, true);
    avisar("");
  } catch {
    avisar("No se pudo buscar la dirección.", "mal");
  }
}
document.getElementById("btn-buscar").onclick = buscar;
document.getElementById("buscar-dir").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); buscar(); }
});
document.getElementById("btn-gps").onclick = () => {
  if (!navigator.geolocation) return avisar("Tu navegador no permite obtener la ubicación.", "mal");
  avisar("Obteniendo tu ubicación…");
  navigator.geolocation.getCurrentPosition(
    (pos) => { mapa?.setView([pos.coords.latitude, pos.coords.longitude], 17); marcar(pos.coords.latitude, pos.coords.longitude, true); avisar(""); },
    () => avisar("No se pudo obtener tu ubicación (permiso denegado o sin señal).", "mal"),
    { enableHighAccuracy: true, timeout: 10000 }
  );
};

// ---------- Guardar ----------
function leerFormulario() {
  const d = Object.fromEntries(new FormData(form).entries());
  const partes = [...tbody.querySelectorAll("tr")].map(tr => ({
    nombre: tr.querySelector('[name="parte_nombre"]').value.trim(),
    serial: tr.querySelector('[name="parte_serial"]').value.trim(),
    cantidad: Number(tr.querySelector('[name="parte_cant"]').value) || 1,
  })).filter(p => p.nombre || p.serial);
  for (const k of Object.keys(d)) if (k.startsWith("parte_")) delete d[k];
  for (const k of Object.keys(d)) if (typeof d[k] === "string") d[k] = d[k].trim();
  // Si la cosa está contigo, no se guardan datos de préstamo.
  if (!ESTADOS_CON_PERSONA.includes(d.estado)) {
    d.prestado_a = d.contacto = d.fecha_entrega = d.fecha_devolucion = "";
  } else if (!ESTADOS_CON_DEVOLUCION.includes(d.estado)) {
    d.fecha_devolucion = "";
  }
  return {
    ...d,
    latitud: d.latitud ? Number(d.latitud) : "",
    longitud: d.longitud ? Number(d.longitud) : "",
    partes,
    fotos: [...inputFotos.files].map(f => f.name).join(", "),
    registrado_por: sesion?.usuario,
  };
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!form.checkValidity()) {
    form.classList.add("validado");
    avisar("Completa los campos obligatorios (*).", "mal");
    form.querySelector(":invalid")?.focus();
    return;
  }
  btnGuardar.disabled = true;
  btnGuardar.textContent = "Guardando…";
  avisar("Guardando en tu Excel…");
  try {
    const datos = leerFormulario();
    const id = await guardarCosa(datos);
    form.reset();
    avisar(`✔ "${datos.nombre}" quedó registrado (ID ${id}).`, "ok");
  } catch (ex) {
    avisar(ex.message, "mal");
  } finally {
    btnGuardar.disabled = false;
    btnGuardar.textContent = "Guardar";
  }
});

form.addEventListener("reset", () => {
  setTimeout(() => {
    tbody.innerHTML = "";
    agregarParte();
    limpiarPrevias();
    contador.textContent = "0";
    form.classList.remove("validado");
    quitarPunto();
    actualizarEstado();
  });
});

actualizarEstado();
