import { exigirSesion, cerrarSesion, puede } from "./auth.js";
import { leerInventario } from "./almacen.js";
import { crearMapaOscuro, iconoNeon } from "./mapa.js";

const sesion = exigirSesion();
document.getElementById("salir").onclick = cerrarSesion;
if (sesion) {
  document.getElementById("quien").textContent = sesion.nombre;
  if (!puede("agregar", sesion)) document.getElementById("enlace-registrar").hidden = true;
}

const lista = document.getElementById("lista");
const mensaje = document.getElementById("mensaje");
const inBuscar = document.getElementById("buscar");
const selEstado = document.getElementById("filtro-estado");

const FUERA = ["Prestado", "En reparación"];
const CLASE_ESTADO = {
  "Lo tengo": "ok", "Prestado": "alerta", "En reparación": "alerta",
  "Regalado": "neutro", "Vendido": "neutro", "Perdido": "mal",
};

const mapa = crearMapaOscuro("mapa");
const capa = mapa ? L.layerGroup().addTo(mapa) : null;

let cosas = [], partes = [];

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const normalizar = (t) => String(t ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function fechaCorta(iso) {
  if (!iso) return "";
  const [a, m, d] = String(iso).split("-");
  return d && m && a ? `${d}-${m}-${a}` : String(iso);
}

function tarjeta(c) {
  const ps = partes.filter(p => p.cosa_id === c.id);
  const tienePunto = c.latitud !== "" && c.longitud !== "" && !isNaN(Number(c.latitud));
  const vencida = c.estado === "Prestado" && c.fecha_devolucion && new Date(c.fecha_devolucion) < new Date(new Date().toDateString());
  const detalle = [c.marca, c.modelo].filter(Boolean).join(" · ");
  const donde = [c.lugar, c.comuna].filter(Boolean).join(" — ");
  return `
    <article class="item" data-id="${esc(c.id)}">
      <header>
        <h3>${esc(c.nombre)}</h3>
        <span class="estado ${CLASE_ESTADO[c.estado] || "neutro"}">${esc(c.estado)}</span>
      </header>
      <p class="meta">${esc(c.categoria)}${detalle ? " · " + esc(detalle) : ""}${c.serial ? ` · <span class="mono">S/N ${esc(c.serial)}</span>` : ""}</p>
      ${c.prestado_a ? `<p class="persona">↳ ${c.estado === "En reparación" ? "En" : "Con"} <strong>${esc(c.prestado_a)}</strong>${c.contacto ? ` (${esc(c.contacto)})` : ""}${c.fecha_entrega ? ` desde el ${esc(fechaCorta(c.fecha_entrega))}` : ""}${c.fecha_devolucion ? ` · devolución: <span class="${vencida ? "vencida" : ""}">${esc(fechaCorta(c.fecha_devolucion))}${vencida ? " (atrasada)" : ""}</span>` : ""}</p>` : ""}
      <p class="donde">⌖ ${esc(donde || "Sin lugar")}${tienePunto ? ` · <button type="button" class="ver-mapa" data-lat="${esc(c.latitud)}" data-lng="${esc(c.longitud)}">ver en mapa</button>` : ""}</p>
      ${ps.length ? `<p class="meta">Partes: ${ps.map(p => esc(p.nombre) + (p.serial ? ` <span class="mono">(${esc(p.serial)})</span>` : "") + (Number(p.cantidad) > 1 ? ` ×${esc(p.cantidad)}` : "")).join(", ")}</p>` : ""}
      ${c.observacion ? `<p class="obs">${esc(c.observacion)}</p>` : ""}
      <p class="pie mono">${esc(c.id)} · ${esc(c.fecha_registro)}</p>
    </article>`;
}

function filtrar() {
  const q = normalizar(inBuscar.value.trim());
  const e = selEstado.value;
  return cosas.filter(c =>
    (!e || c.estado === e) &&
    (!q || normalizar([c.nombre, c.categoria, c.marca, c.modelo, c.serial, c.lugar, c.comuna, c.direccion, c.prestado_a, c.observacion].join(" ")).includes(q))
  );
}

function pintar() {
  const vis = filtrar().slice().reverse(); // lo más reciente primero
  lista.innerHTML = vis.map(tarjeta).join("");
  if (!cosas.length) {
    mensaje.innerHTML = 'Todavía no registras nada. <a href="registrar.html">Registra tu primera cosa</a>.';
  } else {
    mensaje.textContent = vis.length === cosas.length ? "" : `Mostrando ${vis.length} de ${cosas.length}.`;
  }
  lista.querySelectorAll(".ver-mapa").forEach(b => b.onclick = () => {
    mapa?.setView([Number(b.dataset.lat), Number(b.dataset.lng)], 17);
    document.getElementById("mapa").scrollIntoView({ behavior: "smooth", block: "center" });
  });

  if (!capa) return;
  capa.clearLayers();
  const puntos = [];
  for (const c of vis) {
    const lat = Number(c.latitud), lng = Number(c.longitud);
    if (c.latitud === "" || isNaN(lat) || isNaN(lng)) continue;
    puntos.push([lat, lng]);
    const color = FUERA.includes(c.estado) ? "amarillo" : "";
    L.marker([lat, lng], { icon: iconoNeon(color) })
      .bindPopup(`<strong>${esc(c.nombre)}</strong><br>${esc(c.estado)}${c.prestado_a ? " · " + esc(c.prestado_a) : ""}<br>${esc(c.lugar)}`)
      .addTo(capa);
  }
  if (puntos.length) mapa.fitBounds(puntos, { padding: [40, 40], maxZoom: 15 });
}

function resumen() {
  document.getElementById("n-total").textContent = cosas.length;
  document.getElementById("n-conmigo").textContent = cosas.filter(c => c.estado === "Lo tengo").length;
  document.getElementById("n-fuera").textContent = cosas.filter(c => FUERA.includes(c.estado)).length;
}

inBuscar.addEventListener("input", pintar);
selEstado.addEventListener("change", pintar);

(async () => {
  try {
    ({ cosas, partes } = await leerInventario());
    resumen();
    pintar();
  } catch (ex) {
    mensaje.className = "mensaje izq mal";
    mensaje.textContent = ex.message;
  }
})();
