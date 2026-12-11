import { exigirSesion, cerrarSesion, puede } from "./auth.js";
import { guardarEquipo } from "./almacen.js";

const REGIONES = [
  "Arica y Parinacota", "Tarapacá", "Antofagasta", "Atacama", "Coquimbo", "Valparaíso",
  "Metropolitana de Santiago", "Libertador Gral. Bernardo O'Higgins", "Maule", "Ñuble",
  "Biobío", "La Araucanía", "Los Ríos", "Los Lagos", "Aysén", "Magallanes",
];

const sesion = exigirSesion();
document.getElementById("salir").onclick = cerrarSesion;

const form = document.getElementById("form-equipo");
const mensaje = document.getElementById("mensaje");
const btnGuardar = document.getElementById("guardar");

if (sesion) {
  document.getElementById("quien").textContent = sesion.usuario;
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

// ---------- Regiones ----------
const selRegion = document.getElementById("region");
selRegion.innerHTML = '<option value="">Selecciona…</option>' +
  REGIONES.map(r => `<option>${r}</option>`).join("");

function normalizar(t) {
  return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
function elegirRegion(nombre) {
  const n = normalizar(nombre);
  if (!n) return;
  const r = REGIONES.find(x => n.includes(normalizar(x).split(" ")[0]) || normalizar(x).includes(n.replace(/^region (de |del )?/, "")));
  if (r) selRegion.value = r;
}

// ---------- Componentes ----------
const tbody = document.getElementById("componentes");
function agregarComponente() {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input name="comp_nombre" placeholder="Ej. Cargador" aria-label="Componente"></td>
    <td><input name="comp_serial" class="mono" aria-label="Serial del componente"></td>
    <td><input name="comp_cant" type="number" min="1" value="1" class="cant" aria-label="Cantidad"></td>
    <td><button type="button" class="quitar" title="Quitar componente" aria-label="Quitar componente">✕</button></td>`;
  tr.querySelector(".quitar").onclick = () => tr.remove();
  tbody.appendChild(tr);
}
document.getElementById("agregar-comp").onclick = agregarComponente;
agregarComponente();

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

// ---------- Mapa (Leaflet + OpenStreetMap) ----------
const inLat = document.getElementById("latitud");
const inLng = document.getElementById("longitud");
const inDir = document.getElementById("direccion");
const inComuna = document.getElementById("comuna");
const NOMINATIM = "https://nominatim.openstreetmap.org";
let mapa = null, marcador = null;

function iniciarMapa() {
  if (typeof L === "undefined") {
    document.getElementById("mapa").innerHTML =
      '<p class="aviso mal" style="margin:12px">No se pudo cargar el mapa. Revisa tu conexión a internet.</p>';
    return;
  }
  mapa = L.map("mapa").setView([-23.65, -70.4], 5); // Norte de Chile
  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    maxZoom: 19, subdomains: "abcd",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
  }).addTo(mapa);
  mapa.on("click", (e) => marcar(e.latlng.lat, e.latlng.lng, true));
}

const iconoNeon = () => L.divIcon({ className: "", html: '<div class="pin-neon"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });

function marcar(lat, lng, completarDireccion) {
  inLat.value = lat.toFixed(6);
  inLng.value = lng.toFixed(6);
  inLat.setCustomValidity("");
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
  if (completarDireccion) direccionDesdePunto(lat, lng);
}

// Completa dirección, comuna y región a partir del punto (geocodificación inversa).
async function direccionDesdePunto(lat, lng) {
  try {
    const r = await fetch(`${NOMINATIM}/reverse?format=jsonv2&accept-language=es&lat=${lat}&lon=${lng}`);
    if (!r.ok) return;
    const a = (await r.json()).address || {};
    const calle = [a.road, a.house_number].filter(Boolean).join(" ");
    if (calle) inDir.value = calle;
    const comuna = a.city || a.town || a.village || a.municipality || a.county;
    if (comuna) inComuna.value = comuna;
    elegirRegion(a.state);
  } catch { /* sin conexión: el usuario completa a mano */ }
}

async function buscarDireccion() {
  const q = document.getElementById("buscar-dir").value.trim();
  if (!q) return;
  avisar("Buscando dirección…");
  try {
    const r = await fetch(`${NOMINATIM}/search?format=jsonv2&accept-language=es&countrycodes=cl&limit=1&q=${encodeURIComponent(q)}`);
    const [res] = await r.json();
    if (!res) return avisar("No se encontró esa dirección. Prueba agregando la comuna.", "mal");
    const lat = Number(res.lat), lng = Number(res.lon);
    mapa?.setView([lat, lng], 17);
    marcar(lat, lng, true);
    avisar("");
  } catch {
    avisar("No se pudo buscar la dirección.", "mal");
  }
}
document.getElementById("btn-buscar").onclick = buscarDireccion;
document.getElementById("buscar-dir").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); buscarDireccion(); }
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
iniciarMapa();

// ---------- Guardar ----------
function leerFormulario() {
  const d = Object.fromEntries(new FormData(form).entries());
  const componentes = [...tbody.querySelectorAll("tr")].map(tr => ({
    nombre: tr.querySelector('[name="comp_nombre"]').value.trim(),
    serial: tr.querySelector('[name="comp_serial"]').value.trim(),
    cantidad: Number(tr.querySelector('[name="comp_cant"]').value) || 1,
  })).filter(c => c.nombre || c.serial);
  for (const k of Object.keys(d)) if (k.startsWith("comp_")) delete d[k];
  for (const k of Object.keys(d)) if (typeof d[k] === "string") d[k] = d[k].trim();
  return {
    ...d,
    latitud: Number(d.latitud),
    longitud: Number(d.longitud),
    componentes,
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
  if (!inLat.value || !inLng.value) {
    avisar("Marca la ubicación del equipo en el mapa.", "mal");
    document.getElementById("mapa").scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  btnGuardar.disabled = true;
  btnGuardar.textContent = "Guardando…";
  avisar("Guardando en equipos.xlsx…");
  try {
    const id = await guardarEquipo(leerFormulario());
    form.reset();
    avisar(`✔ Equipo guardado con ID ${id}.`, "ok");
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
    agregarComponente();
    limpiarPrevias();
    contador.textContent = "0";
    form.classList.remove("validado");
    if (marcador) { marcador.remove(); marcador = null; }
    inLat.value = inLng.value = "";
  });
});
